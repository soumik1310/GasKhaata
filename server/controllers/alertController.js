import mongoose from "mongoose";
import Alert from "../models/alert.js";
import { runAlertCheck } from "../jobs/alertJob.js";

export const getAlerts = async (req, res) => {
  try {
    const query = Alert.find({ supplier: req.supplierId });
    query.sort({ createdAt: -1 }); // newest first
    query.limit(50);
    const alerts = await query;

    let unread = 0;

    for (const alert of alerts) {
      if (!alert.read) {
        unread = unread + 1;
      }
    }

    res.json({
      unread: unread,
      alerts: alerts
    });
  } catch (error) {
    console.error("Alerts error:", error.message);
    res.status(500);
    res.json({ message: "Server error" });
  }
};

export const runAlertsNow = async (req, res) => {
  try {
    const created = await runAlertCheck(req.supplierId);
    res.json({ created: created });
  } catch (error) {
    console.error("Alerts error:", error.message);
    res.status(500);
    res.json({ message: "Server error" });
  }
};

export const markAlertRead = async (req, res) => {
  try {
    const isValid = mongoose.isValidObjectId(req.params.id);

    if (!isValid) {
      res.status(400);
      return res.json({ message: "Invalid alert id" });
    }

    const filter = { _id: req.params.id, supplier: req.supplierId };
    const change = { read: true };
    const options = { returnDocument: "after" };

    const alert = await Alert.findOneAndUpdate(filter, change, options);

    if (!alert) {
      res.status(404);
      return res.json({ message: "Alert not found" });
    }

    res.json(alert);
  } catch (error) {
    console.error("Alerts error:", error.message);
    res.status(500);
    res.json({ message: "Server error" });
  }
};