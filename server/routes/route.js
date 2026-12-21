import express from "express";
import { planRoute } from "../controllers/routeController.js";

const router = express.Router();

router.post("/plan", planRoute);

export default router;