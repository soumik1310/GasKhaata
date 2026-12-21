import express from "express";
import {
  getAlerts,
  runAlertsNow,
  markAlertRead
} from "../controllers/alertController.js";

const router = express.Router();

// GET /api/alerts -> latest 50 alerts, newest first
router.get("/", getAlerts);

// POST /api/alerts/run-now -> run the alert check now for this distributor
router.post("/run-now", runAlertsNow);

// PATCH /api/alerts/:id/read -> mark one alert as read
router.patch("/:id/read", markAlertRead);

export default router;