import PaymentService from "../Services/paymentServices.js";
import AppError from "../utils/AppError.js";

function handlePaymentError(res, error) {
    if (error instanceof AppError) {
        const payload = {
            success: false,
            message: error.message,
        };
        if (error.field) payload.field = error.field;
        return res.status(error.statusCode).json(payload);
    }

    console.error("Payment Error:", error);
    return res.status(500).json({
        success: false,
        message: error.message,
    });
}

/**
 * Thin HTTP adapter for Payment routes.
 * Delegates all domain math, validations, and persistence to PaymentService.
 */
class PaymentController {
    async createPayment(req, res) {
        try {
            const donePayment = await PaymentService.recordMemberPayment({
                userId: req.params.id,
                amount: req.body?.amount,
                type: req.body?.type,
                isRenewal: Boolean(req.body?.isRenewal),
                createdBy: req.admin?._id || null,
            });

            return res.status(201).json({
                success: true,
                message: "Payment recorded successfully",
                data: donePayment,
            });
        } catch (error) {
            return handlePaymentError(res, error);
        }
    }

    async getPayments(req, res) {
        try {
            const payments = await PaymentService.getAllPayments();
            return res.status(200).json({ success: true, data: payments });
        } catch (error) {
            return handlePaymentError(res, error);
        }
    }

    async getPaymentsByUser(req, res) {
        try {
            const payments = await PaymentService.getPaymentsByUserId(req.params.id);
            return res.status(200).json({ success: true, data: payments });
        } catch (error) {
            return handlePaymentError(res, error);
        }
    }
}

export default new PaymentController();
