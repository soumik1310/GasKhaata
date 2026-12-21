import express from "express";
import { getBriefing, getStockPlan } from "../controllers/briefingController.js";
const router = express.Router();
router.get("/", getBriefing);
router.get("/stock", getStockPlan);

export default router;