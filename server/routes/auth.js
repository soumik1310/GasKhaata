import express from "express";
import auth from "../middleware/auth.js";
import {
  register,
  login,
  logout,
  getMe,
  getSession
} from "../controllers/authController.js";

const router = express.Router();
router.post("/register", register);
router.post("/login", login);
router.post("/logout", logout);
router.get("/me", auth, getMe);
router.get("/session", auth, getSession);

export default router;