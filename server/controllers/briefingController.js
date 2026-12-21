import Supplier from "../models/supplier.js";
import Household from "../models/household.js";
import Alert from "../models/alert.js";
import { buildInput, generateBriefing } from "../services/briefing.js";
import { planStock } from "../services/stock.js";

export const getBriefing = async (req, res) => {
  try {
    const supplier = await Supplier.findById(req.supplierId);

    if (!supplier) {
      res.status(404);
      return res.json({ message: "Supplier not found" });
    }

    const households = await Household.find({ supplier: req.supplierId });

    const unreadAlerts = await Alert.countDocuments({
      supplier: req.supplierId,
      read: false
    });

    const input = buildInput({
      households: households,
      settings: supplier.settings,
      unreadAlerts: unreadAlerts
    });

    try {
      const supplierId = String(req.supplierId);
      const briefing = await generateBriefing(supplierId, input);

      res.json({
        text: briefing.text,
        source: briefing.source
      });
    } catch (error) {
      // the AI is a separate service, so this is a 502, not our server's fault
      console.error("Briefing AI failed:", error.message);
      res.status(502);
      res.json({ message: "Could not write the briefing. Try again." });
    }
  } catch (error) {
    console.error("Briefing error:", error.message);
    res.status(500);
    res.json({ message: "Server error" });
  }
};

export const getStockPlan = async (req, res) => {
  try {
    const supplier = await Supplier.findById(req.supplierId);

    if (!supplier) {
      res.status(404);
      return res.json({ message: "Supplier not found" });
    }

    const households = await Household.find({ supplier: req.supplierId });

    const plan = planStock(households, supplier.settings);
    res.json(plan);
  } catch (error) {
    console.error("Stock plan error:", error.message);
    res.status(500);
    res.json({ message: "Server error" });
  }
};