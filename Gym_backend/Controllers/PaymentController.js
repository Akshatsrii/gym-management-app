
import PaymentService from "../Services/paymentServices.js";
import UserServices from "../Services/UserServices.js";
import PlansServices from "../Services/PlansServices.js";

class PaymentController {

    async createPayment(req, res) {
        try {
            const userId = req.params.id;
            const { amount, type } = req.body;

            // 1. Validate payment amount
            const paymentAmount = Number(amount);

            if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) {
                return res.status(400).json({
                    success: false,
                    message: "Please provide a valid payment amount"
                });
            }

            // 2. Fetch user
            const user = await UserServices.getUserById(userId);

            if (!user) {
                return res.status(404).json({
                    success: false,
                    message: "User not found"
                });
            }

            // 3. Get user's plan ID
            const planId = user.plan?._id || user.plan;

            if (!planId) {
                return res.status(400).json({
                    success: false,
                    message: "User has no assigned plan"
                });
            }

            // 4. Fetch plan
            const plan = await PlansServices.getPlanById(planId);

            if (!plan) {
                return res.status(404).json({
                    success: false,
                    message: "Plan not found"
                });
            }

            if (!plan.isActive) {
                return res.status(400).json({
                    success: false,
                    message: "This plan is inactive"
                });
            }

            // 5. Validate plan price
            const price = Number(plan.price);

            if (!Number.isFinite(price) || price < 0) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid plan price"
                });
            }

            // 6. Calculate remaining amount
            const remainingAmount = price - paymentAmount;

            if (remainingAmount < 0) {
                return res.status(400).json({
                    success: false,
                    message: "Payment cannot exceed plan price"
                });
            }

            // 7. Create payment
            const donePayment = await PaymentService.createPayment({
                user: userId,
                plan: planId,
                amountPaid: paymentAmount,
                remainingAmount: remainingAmount,
                createdBy: req.admin?._id,
                paymentMethod: type
            });

            // 8. Update user payment history
            await UserServices.updateUser(userId, {
                $push: {
                    payments: donePayment._id
                }
            });

            return res.status(201).json({
                success: true,
                message: "Payment recorded successfully",
                data: donePayment
            });

        } catch (error) {
            console.error("Payment Error:", error);

            return res.status(500).json({
                success: false,
                message: error.message
            });
        }
    }
}

export default new PaymentController();
