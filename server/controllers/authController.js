import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import Supplier from "../models/supplier.js";

const isProd = process.env.NODE_ENV === "production";

const cookieOptions = {
  httpOnly: true, // page JavaScript can't read it
  secure: isProd, // production: HTTPS only
  sameSite: isProd ? "none" : "lax",
  maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days in milliseconds
};

// creates the token and saves it in a cookie
const setAuthCookie = (res, id) => {
  const payload = { id: id, role: "owner" };
  const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: "7d" });
  res.cookie("token", token, cookieOptions);
};

export const register = async (req, res) => {
  try {
    let body = req.body;

    if (!body) {
      body = {};
    }

    const name = body.name;
    const password = body.password;
    let email = body.email;

    if (!name || !email || !password) {
      res.status(400);
      return res.json({ message: "All fields are required" });
    }

    email = email.toLowerCase();
    email = email.trim();

    if (password.length < 6) {
      res.status(400);
      return res.json({ message: "Password must be at least 6 characters" });
    }

    const exists = await Supplier.findOne({ email: email });

    if (exists) {
      res.status(409);
      return res.json({ message: "Email already registered" });
    }

    const hashed = await bcrypt.hash(password, 10);

    const supplier = await Supplier.create({
      name: name,
      email: email,
      password: hashed
    });

    setAuthCookie(res, supplier._id);

    res.status(201);
    res.json({
      supplier: { id: supplier._id, name: supplier.name, email: supplier.email }
    });
  } catch (error) {
    console.error("Register error:", error.message);
    res.status(500);
    res.json({ message: "Server error" });
  }
};

export const login = async (req, res) => {
  try {
    let body = req.body;

    if (!body) {
      body = {};
    }

    const password = body.password;
    let email = body.email;

    if (!email || !password) {
      res.status(400);
      return res.json({ message: "Email and password required" });
    }

    email = email.toLowerCase();
    email = email.trim();

    const supplier = await Supplier.findOne({ email: email });

    if (!supplier) {
      res.status(401);
      return res.json({ message: "Invalid email or password" });
    }

    const match = await bcrypt.compare(password, supplier.password);

    if (!match) {
      res.status(401);
      return res.json({ message: "Invalid email or password" });
    }

    setAuthCookie(res, supplier._id);

    res.json({
      supplier: { id: supplier._id, name: supplier.name, email: supplier.email }
    });
  } catch (error) {
    console.error("Login error:", error.message);
    res.status(500);
    res.json({ message: "Server error" });
  }
};

export const logout = (req, res) => {
  // same options as the cookie, but without maxAge
  const clearOptions = {
    httpOnly: cookieOptions.httpOnly,
    secure: cookieOptions.secure,
    sameSite: cookieOptions.sameSite
  };

  res.clearCookie("token", clearOptions);
  res.json({ message: "Logged out" });
};

export const getMe = async (req, res) => {
  try {
    const query = Supplier.findById(req.supplierId);
    query.select("-password"); // leave out the password
    const supplier = await query;

    if (!supplier) {
      res.status(401);
      return res.json({ message: "Supplier not found" });
    }

    res.json(supplier);
  } catch (error) {
    console.error("Get me error:", error.message);
    res.status(500);
    res.json({ message: "Server error" });
  }
};

export const getSession = async (req, res) => {
  try {
    const query = Supplier.findById(req.supplierId);
    query.select("-password");
    const supplier = await query;

    if (!supplier) {
      res.status(401);
      return res.json({ message: "Supplier not found" });
    }

    res.json({
      role: "owner",
      user: { id: supplier._id, name: supplier.name, email: supplier.email }
    });
  } catch (error) {
    console.error("Session error:", error.message);
    res.status(500);
    res.json({ message: "Server error" });
  }
};