import Supplier from "../models/supplier.js";

const PHONE_FORMAT = /^\+?[0-9\s-]{7,20}$/;

export const getSettings = async (req, res) => {
  try {
    const supplier = await Supplier.findById(req.supplierId);

    if (!supplier) {
      res.status(404);
      return res.json({ message: "Supplier not found" });
    }

    res.json(supplier.settings);
  } catch (error) {
    console.error("Settings error:", error.message);
    res.status(500);
    res.json({ message: "Server error" });
  }
};

export const updateSettings = async (req, res) => {
  try {
    let body = req.body;

    if (!body) {
      body = {};
    }

    const updates = {};

    if (body.alertLeadDays !== undefined) {
      updates["settings.alertLeadDays"] = body.alertLeadDays;
    }

    if (body.vehicleCapacity !== undefined) {
      updates["settings.vehicleCapacity"] = body.vehicleCapacity;
    }

    // the depot needs both numbers, or the route can't start
    if (body.depot !== undefined) {
      const depot = body.depot;

      if (!depot || typeof depot.lat !== "number" || typeof depot.lng !== "number") {
        res.status(400);
        return res.json({ message: "Depot needs lat and lng as numbers" });
      }

      updates["settings.depot"] = {
        lat: depot.lat,
        lng: depot.lng
      };
    }

    // stock must be a whole number, 0 or more
    if (body.stockDomestic !== undefined) {
      const isWholeNumber = Number.isInteger(body.stockDomestic);

      if (!isWholeNumber || body.stockDomestic < 0) {
        res.status(400);
        return res.json({ message: "Stock must be a whole number, 0 or more" });
      }

      updates["settings.stockDomestic"] = body.stockDomestic;
    }

    if (body.stockCommercial !== undefined) {
      const isWholeNumber = Number.isInteger(body.stockCommercial);

      if (!isWholeNumber || body.stockCommercial < 0) {
        res.status(400);
        return res.json({ message: "Stock must be a whole number, 0 or more" });
      }

      updates["settings.stockCommercial"] = body.stockCommercial;
    }

    // an empty string clears the phone number
    if (body.phone !== undefined) {
      if (typeof body.phone !== "string") {
        res.status(400);
        return res.json({ message: "Enter a valid phone number" });
      }

      const phone = body.phone.trim();
      const isValid = PHONE_FORMAT.test(phone);

      if (phone !== "" && !isValid) {
        res.status(400);
        return res.json({ message: "Enter a valid phone number" });
      }

      updates["settings.phone"] = phone;
    }

    const supplier = await Supplier.findByIdAndUpdate(
      req.supplierId,
      { $set: updates },
      { returnDocument: "after", runValidators: true }
    );

    if (!supplier) {
      res.status(404);
      return res.json({ message: "Supplier not found" });
    }

    res.json(supplier.settings);
  } catch (error) {
    console.error("Settings error:", error.message);

    if (error.name === "ValidationError") {
      res.status(400);
      return res.json({ message: error.message });
    }

    res.status(500);
    res.json({ message: "Server error" });
  }
};