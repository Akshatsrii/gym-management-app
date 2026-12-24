import mongoose from "mongoose";

const PaymentSchema = new mongoose.Schema({
    amountPaid: {
        type: Number,
        required: true,
        min: 0,
    },
    remainingAmount:{
        type:Number,
        required:true,
        default:0
    },
    paymentDate: {
        type: Date,
        default: Date.now,
    },
    paymentMethod: {
        type:String,
        enum:["UPI","CASH"],
        default:"CASH"
    },
    status: {
        type: String,
        enum: ["pending", "completed", "failed"],
        default: "pending",
    },
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    plan: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Plan",
        required: true,
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Admin",
    },
}, { timestamps: true });

export default mongoose.model("Payment", PaymentSchema);