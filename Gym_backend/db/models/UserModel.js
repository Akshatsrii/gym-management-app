import mongoose from "mongoose";

const UserSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
    },
    email: {
        type: String,
        required: true,
        unique: true,
    },
    Mobile: {
        type: String,
        required: true,
    },
    DateOfBirth: {
        type: Date,
        required: true,
    },
    createdAt: {
        type: Date,
        default: Date.now,
    },
    DateOfJoining: {
        type: Date,
        required: true,
    },
    plan: {
        type:mongoose.Schema.Types.ObjectId,
        ref: "Plan",
    },
    payments:[{
        type:mongoose.Schema.Types.ObjectId,
        ref:"Payment"
    }],
    createdBy: {
        type:mongoose.Schema.Types.ObjectId,
        ref: "Admin",
    },
}, { timestamps: true });

export default mongoose.model("User", UserSchema);