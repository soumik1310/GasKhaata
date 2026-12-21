import mongoose from "mongoose";
import Supplier from "../models/supplier.js";
import Household from "../models/household.js";
import { predictRunout } from "../services/prediction.js";
import { routeDistance } from "../services/routing.js";
import { osrmTrip } from "../services/osrm.js";

const MAX_STOPS = 30;
const round2 = (n) => Math.round(n * 100) / 100;

// turns a household into a route stop
const toStop = (household) => {
  const prediction = predictRunout(household);

  return {
    id: String(household._id),
    name: household.name,
    area: household.area,
    lat: household.location.lat,
    lng: household.location.lng,
    status: prediction.status,
    daysLeft: prediction.daysLeft,
    runoutDate: prediction.runoutDate,
    cylinderType: household.cylinderType,
    people: household.people
  };
};

export const planRoute = async (req, res) => {
  try {
    const rawIds = req.body?.ids;
    if (!Array.isArray(rawIds) || rawIds.length === 0) {
      return res.status(400).json({ message: "Pick at least one household" });
    }

    const ids = [...new Set(rawIds.map(String))];
    if (ids.length > MAX_STOPS) {
      return res.status(400).json({ message: `Pick at most ${MAX_STOPS} households` });
    }
    if (!ids.every((id) => mongoose.isValidObjectId(id))) {
      return res.status(400).json({ message: "Invalid household id" });
    }

    // 1. the depot is where the route starts and ends
    const supplier = await Supplier.findById(req.supplierId);
    const location = supplier?.settings?.depot;
    if (!location || location.lat == null || location.lng == null) {
      return res.status(400).json({ message: "Set your depot location in Settings first" });
    }
    const depot = { lat: location.lat, lng: location.lng };

    // 2. only this distributor's picked households, most urgent first
    const households = await Household.find({ _id: { $in: ids }, supplier: req.supplierId });
    if (households.length === 0) {
      return res.status(400).json({ message: "None of the picked households were found" });
    }
    const stops = households
      .map(toStop)
      .sort((a, b) => (a.daysLeft ?? 9999) - (b.daysLeft ?? 9999));

    // 3. distance if visited in urgency order (straight line)
    const before = routeDistance(depot, stops);

    // 4. ask OSRM for the best visiting order
    const trip = await osrmTrip(depot, stops);
    const after = routeDistance(depot, trip.order);

    res.json({
      depot,
      stops: trip.order.map((stop, i) => ({ ...stop, sequence: i + 1 })),
      distanceBeforeKm: round2(before),
      distanceAfterKm: round2(after),
      savedKm: round2(Math.max(0, before - after)),
      roadDistanceKm: trip.roadDistanceKm,
      roadDurationMin: trip.roadDurationMin
    });
  } catch (error) {
    console.error("Route error:", error.message);

    if (error.message.startsWith("OSRM") || error.name === "TimeoutError") {
      return res.status(502).json({ message: "Route service is unavailable. Try again shortly." });
    }
    res.status(500).json({ message: "Server error" });
  }
};