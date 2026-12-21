import mongoose from "mongoose";
import Household from "../models/household.js";
import Supplier from "../models/supplier.js";
import { predictRunout } from "../services/prediction.js";
import { sendRefillEmail } from "../services/email.js";

const EDITABLE = [
  "name",
  "area",
  "email",
  "people",
  "cylinderType",
  "location",
  "expectedCycleDays",
  "alertLeadDays"
];

// gives the date in India time, like "2026-12-21"
const istDay = (date) => {
  const givenDate = new Date(date);
  const istTime = givenDate.getTime() + 5.5 * 3600000;
  const istDate = new Date(istTime);
  const text = istDate.toISOString();
  return text.slice(0, 10);
};

const refilledToday = (household) => {
  const today = istDay(Date.now());

  for (const refill of household.refills) {
    const refillDay = istDay(refill.date);

    if (refillDay === today) {
      return true;
    }
  }

  return false;
};

const withPrediction = (household) => {
  const today = istDay(Date.now());
  const planned = household.deliveryPlannedFor === today;
  const done = refilledToday(household);
  const data = household.toObject();
  const prediction = predictRunout(household);

  return {
    ...data,
    prediction: prediction,
    plannedToday: planned && !done,
    deliveredToday: planned && done
  };
};

const emailRefill = async (household, supplierId, date) => {
  try {
    const query = Supplier.findById(supplierId);
    query.select("name settings.phone");
    const supplier = await query;

    const prediction = predictRunout(household);

    await sendRefillEmail({
      household: household,
      supplier: supplier,
      date: date,
      nextRunout: prediction.runoutDate
    });
  } catch (error) {
    console.error("Refill email failed:", error.message);
  }
};

export const validateId = (req, res, next, id) => {
  const isValid = mongoose.isValidObjectId(id);

  if (!isValid) {
    res.status(400);
    return res.json({ message: "Invalid household id" });
  }

  next();
};

export const getHouseholds = async (req, res) => {
  try {
    const households = await Household.find({ supplier: req.supplierId });
    const result = [];

    for (const household of households) {
      const item = withPrediction(household);
      result.push(item);
    }

    // least days left comes first
    result.sort((a, b) => {
      const daysA = a.prediction.daysLeft ?? Number.MAX_SAFE_INTEGER;
      const daysB = b.prediction.daysLeft ?? Number.MAX_SAFE_INTEGER;
      return daysA - daysB;
    });

    res.json(result);
  } catch (error) {
    console.error("Households error:", error.message);
    res.status(500);
    res.json({ message: "Server error" });
  }
};

export const getSummary = async (req, res) => {
  try {
    const households = await Household.find({ supplier: req.supplierId });

    const counts = {
      Overdue: 0,
      Urgent: 0,
      "Due Soon": 0,
      Safe: 0,
      "No data": 0
    };

    for (const household of households) {
      const prediction = predictRunout(household);
      counts[prediction.status] = counts[prediction.status] + 1;
    }

    const actionNeeded = counts.Overdue + counts.Urgent + counts["Due Soon"];

    res.json({
      total: households.length,
      overdue: counts.Overdue,
      urgent: counts.Urgent,
      dueSoon: counts["Due Soon"],
      safe: counts.Safe,
      noData: counts["No data"],
      actionNeeded: actionNeeded
    });
  } catch (error) {
    console.error("Households error:", error.message);
    res.status(500);
    res.json({ message: "Server error" });
  }
};

export const addHousehold = async (req, res) => {
  try {
    const data = {};

    for (const field of EDITABLE) {
      if (req.body[field] !== undefined) {
        data[field] = req.body[field];
      }
    }

    const refills = [];

    if (Array.isArray(req.body.refills)) {
      for (const date of req.body.refills) {
        refills.push({ date: date });
      }
    }

    data.refills = refills;
    data.supplier = req.supplierId;

    const household = await Household.create(data);

    res.status(201);
    res.json(household);
  } catch (error) {
    if (error.code === 11000) {
      res.status(409);
      return res.json({ message: "A household with this name already exists" });
    }

    if (error.name === "ValidationError") {
      res.status(400);
      return res.json({ message: error.message });
    }

    console.error("Households error:", error.message);
    res.status(500);
    res.json({ message: "Server error" });
  }
};

export const deleteHousehold = async (req, res) => {
  try {
    const household = await Household.findOneAndDelete({
      _id: req.params.id,
      supplier: req.supplierId
    });

    if (!household) {
      res.status(404);
      return res.json({ message: "Household not found" });
    }

    res.json({ message: "Household deleted" });
  } catch (error) {
    console.error("Households error:", error.message);
    res.status(500);
    res.json({ message: "Server error" });
  }
};

export const planRefill = async (req, res) => {
  try {
    const household = await Household.findOne({
      _id: req.params.id,
      supplier: req.supplierId
    });

    if (!household) {
      res.status(404);
      return res.json({ message: "Household not found" });
    }

    if (refilledToday(household)) {
      res.status(409);
      return res.json({ message: "This household is already refilled today" });
    }

    household.deliveryPlannedFor = istDay(Date.now());
    await household.save();

    const result = withPrediction(household);
    res.json(result);
  } catch (error) {
    console.error("Households error:", error.message);
    res.status(500);
    res.json({ message: "Server error" });
  }
};

export const cancelPlannedRefill = async (req, res) => {
  try {
    const filter = { _id: req.params.id, supplier: req.supplierId };
    const change = { $unset: { deliveryPlannedFor: "" } };
    const options = { returnDocument: "after" };

    const household = await Household.findOneAndUpdate(filter, change, options);

    if (!household) {
      res.status(404);
      return res.json({ message: "Household not found" });
    }

    const result = withPrediction(household);
    res.json(result);
  } catch (error) {
    console.error("Households error:", error.message);
    res.status(500);
    res.json({ message: "Server error" });
  }
};

export const logRefill = async (req, res) => {
  try {
    const household = await Household.findOne({
      _id: req.params.id,
      supplier: req.supplierId
    });

    if (!household) {
      res.status(404);
      return res.json({ message: "Household not found" });
    }

    if (refilledToday(household)) {
      res.status(409);
      return res.json({ message: "A refill is already logged for today" });
    }

    const date = new Date();
    household.refills.push({ date: date });
    household.alertedForCycle = false;
    await household.save();

    let stock = "settings.stockDomestic";

    if (household.cylinderType === "commercial_19kg") {
      stock = "settings.stockCommercial";
    }

    // a stock problem should not fail the refill
    try {
      const filter = { _id: req.supplierId, [stock]: { $gt: 0 } };
      const change = { $inc: { [stock]: -1 } };
      await Supplier.updateOne(filter, change);
    } catch (error) {
      console.error("Stock update failed:", error.message);
    }

    // no await, so the response doesn't wait for the email
    if (household.email) {
      emailRefill(household, req.supplierId, date);
    }

    res.status(201);
    res.json(household);
  } catch (error) {
    console.error("Households error:", error.message);
    res.status(500);
    res.json({ message: "Server error" });
  }
};