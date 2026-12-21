import express from "express";
import {
  validateId,
  getHouseholds,
  getSummary,
  addHousehold,
  deleteHousehold,
  planRefill,
  cancelPlannedRefill,
  logRefill
} from "../controllers/householdController.js";

const router = express.Router();

router.param("id", validateId);

router.get("/", getHouseholds);
router.get("/summary", getSummary);
router.post("/", addHousehold);
router.delete("/:id", deleteHousehold);
router.post("/:id/plan-refill", planRefill);
router.delete("/:id/plan-refill", cancelPlannedRefill);
router.post("/:id/refills", logRefill);

export default router;