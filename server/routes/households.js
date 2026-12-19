
import express from "express";
import mongoose from "mongoose";

import Household from "../models/household.js";
import Supplier from "../models/supplier.js";

import { predictRunout } from "../services/prediction.js";
import { sendRefillEmail } from "../services/email.js";


const router = express.Router();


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


const istDay = (date) => {
  const convertedDate = new Date(date);

  const istDate = new Date(
    convertedDate.getTime() + 5.5 * 3600000
  );

  return istDate.toISOString().slice(0, 10);
};


const todayIST = () => {
  return istDay(Date.now());
};


const refilledToday = (household) => {
  return household.refills.some((refill) => {
    return istDay(refill.date) === todayIST();
  });
};


const own = (req) => {
  return {
    _id: req.params.id,
    supplier: req.supplierIdhi
  };
};


const notFound = (res) => {
  return res.status(404).json({
    message: "Household not found"
  });
};


const withPrediction = (household) => {
  const planned = household.deliveryPlannedFor === todayIST();

  const done = refilledToday(household);

  const householdData = household.toObject();

  const prediction = predictRunout(household);

  return {
    ...householdData,
    prediction: prediction,
    plannedToday: planned && !done,
    deliveredToday: planned && done
  };
};


router.param("id", (req, res, next, id) => {
  const isValid = mongoose.isValidObjectId(id);

  if (isValid) {
    return next();
  }

  return res.status(400).json({
    message: "Invalid household id"
  });
});


router.get("/", async (req, res) => {
  const households = await Household.find({
    supplier: req.supplierId
  });

  const householdsWithPrediction = households.map((household) => {
    return withPrediction(household);
  });

  const getDaysLeft = (household) => {
    return household.prediction.daysLeft ?? Number.MAX_SAFE_INTEGER;
  };

  const sortedHouseholds = householdsWithPrediction.sort((a, b) => {
    return getDaysLeft(a) - getDaysLeft(b);
  });

  res.json(sortedHouseholds);
});


router.get("/summary", async (req, res) => {
  const households = await Household.find({
    supplier: req.supplierId
  });

  const counts = {
    Overdue: 0,
    Urgent: 0,
    "Due Soon": 0,
    Safe: 0,
    "No data": 0
  };

  households.forEach((household) => {
    const prediction = predictRunout(household);

    const status = prediction.status;

    counts[status] = counts[status] + 1;
  });

  res.json({
    total: households.length,
    overdue: counts.Overdue,
    urgent: counts.Urgent,
    dueSoon: counts["Due Soon"],
    safe: counts.Safe,
    noData: counts["No data"],

    actionNeeded:
      counts.Overdue +
      counts.Urgent +
      counts["Due Soon"]
  });
});


router.post("/", async (req, res) => {
  const allowedFields = EDITABLE.filter((field) => {
    return req.body[field] !== undefined;
  });

  const dataEntries = allowedFields.map((field) => {
    return [field, req.body[field]];
  });

  const data = Object.fromEntries(dataEntries);


  let refills = [];

  if (Array.isArray(req.body.refills)) {
    refills = req.body.refills.map((date) => {
      return {
        date: date
      };
    });
  }


  const household = await Household.create({
    ...data,
    refills: refills,
    supplier: req.supplierId
  });


  res.status(201).json(household);
});


router.delete("/:id", async (req, res) => {
  const household = await Household.findOneAndDelete(
    own(req)
  );

  if (!household) {
    return notFound(res);
  }

  res.json({
    message: "Household deleted"
  });
});


router.post("/:id/plan-refill", async (req, res) => {
  const household = await Household.findOne(
    own(req)
  );

  if (!household) {
    return notFound(res);
  }

  if (refilledToday(household)) {
    return res.status(409).json({
      message: "This household is already refilled today"
    });
  }

  household.deliveryPlannedFor = todayIST();

  await household.save();

  res.json(withPrediction(household));
});


router.delete("/:id/plan-refill", async (req, res) => {
  const household = await Household.findOneAndUpdate(
    own(req),
    {
      $unset: {
        deliveryPlannedFor: ""
      }
    },
    {
      returnDocument: "after"
    }
  );

  if (!household) {
    return notFound(res);
  }

  res.json(withPrediction(household));
});


router.post("/:id/refills", async (req, res) => {
  const household = await Household.findOne(
    own(req)
  );

  if (!household) {
    return notFound(res);
  }

  if (refilledToday(household)) {
    return res.status(409).json({
      message: "A refill is already logged for today"
    });
  }


  const date = new Date();

  household.refills.push({
    date: date
  });

  household.alertedForCycle = false;

  await household.save();


  let stock;

  if (household.cylinderType === "commercial_19kg") {
    stock = "settings.stockCommercial";
  } else {
    stock = "settings.stockDomestic";
  }


  await Supplier.updateOne(
    {
      _id: req.supplierId,
      [stock]: {
        $gt: 0
      }
    },
    {
      $inc: {
        [stock]: -1
      }
    }
  ).catch((error) => {
    console.error("Stock update failed:", error.message);
  });


  if (household.email) {
    Supplier.findById(req.supplierId)
      .select("name settings.phone")
      .then((supplier) => {
        const nextRunout = predictRunout(household).runoutDate;

        return sendRefillEmail({
          household: household,
          supplier: supplier,
          date: date,
          nextRunout: nextRunout
        });
      })
      .catch((error) => {
        console.error("Refill email failed:", error.message);
      });
  }


  res.status(201).json(household);
});


router.use((err, req, res, next) => {
  if (err.code === 11000) {
    return res.status(409).json({
      message: "A household with this name already exists"
    });
  }

  if (err.name === "ValidationError") {
    return res.status(400).json({
      message: err.message
    });
  }

  console.error("Households error:", err.message);

  res.status(500).json({
    message: "Server error"
  });
});


export default router;
