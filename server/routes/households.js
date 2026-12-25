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


router.get("/", getHouseholds);
router.get("/summary", getSummary);
router.post("/", addHousehold);
router.delete("/:id", validateId, deleteHousehold);
router.post("/:id/plan-refill", validateId, planRefill);
router.delete("/:id/plan-refill", validateId, cancelPlannedRefill);
router.post("/:id/refills", validateId, logRefill);

export default router;