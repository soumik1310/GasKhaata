import mongoose from "mongoose";

const refillSchema = new mongoose.Schema({
  date: {
    type: Date,
    required: true,
  },
});

const householdSchema = new mongoose.Schema(
  {
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Supplier",
      required: true,
      index: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    area: {
      type: String,
      trim: true,
    },

    email: {
      type: String,
      trim: true,
      lowercase: true,
      match: [/^\S+@\S+\.\S+$/, "Enter a valid email address"],
    },

    people: {
      type: Number,
      required: true,
      min: 1,
    },

    cylinderType: {
      type: String,
      enum: ["domestic_14_2kg", "commercial_19kg"],
      default: "domestic_14_2kg",
    },

    location: {
      lat: {
        type: Number,
        required: true,
        min: -90,
        max: 90,
      },
      lng: {
        type: Number,
        required: true,
        min: -180,
        max: 180,
      },
    },

    expectedCycleDays: {
      type: Number,
      min: 1, 
    },

    alertLeadDays: {
      type: Number,
      min: 0, 
    },

    refills: [refillSchema],

    alertedForCycle: {
      type: Boolean,
      default: false,
    },

    
    deliveryPlannedFor: {
      type: String,
    },
  },
  { timestamps: true }
);

householdSchema.index(
  { supplier: 1, name: 1 },
  { unique: true, collation: { locale: "en", strength: 2 } }
);

export default mongoose.model("Household", householdSchema);