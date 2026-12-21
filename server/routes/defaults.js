import express from "express";
import { getDefaults } from "../controllers/defaultsController.js";

const router = express.Router();
router.get("/", getDefaults);

export default router;