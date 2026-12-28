import PaymentController from "../Controllers/PaymentController.js";
import express from "express";
import isAdmin from "../middlewares/isAdmin.js";

const router = express.Router();

router.get("/payments", isAdmin, PaymentController.getPayments);
router.get("/payments/user/:id", isAdmin, PaymentController.getPaymentsByUser);
router.post("/payments/create/:id", isAdmin, PaymentController.createPayment);

export default router;
