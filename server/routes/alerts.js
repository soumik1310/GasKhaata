import express from "express";
import {
  getAlerts,
  runAlertsNow,
  markAlertRead
} from "../controllers/alertController.js";

const router = express.Router();
router.get("/", getAlerts);
router.post("/run-now", runAlertsNow);
router.patch("/:id/read", markAlertRead);

export default router;