import jwt from "jsonwebtoken";


export default function auth(req, res, next) {
  const token = req.cookies?.token;
  if (!token) {
    return res.status(401).json({ message: "No token provided" });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: "Invalid or expired token" });
  }

  
  if (decoded.role !== "owner") {
    return res.status(401).json({ message: "Please log in again" });
  }

  req.role = "owner";
  req.supplierId = decoded.id;
  next();
}