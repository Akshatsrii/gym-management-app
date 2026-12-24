import mongoose from "mongoose";

const planSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        unique: true
    },

    duration: {
        type: Number,
        required: true
    },

    durationType: {
        type: String,
        enum: ["day", "month", "year"],
        default: "month"
    },

    price: {
        type: Number,
        required: true,
        min: 0
    },
    isActive: {
        type: Boolean,
        default: true
    }

}, { timestamps: true });

export default mongoose.model("Plan", planSchema);
