import PaymentController from "../Controllers/PaymentController.js";
import express from "express";
const router =express.Router();

router.post("/payments/create/:id",PaymentController.createPayment);

export default router;
