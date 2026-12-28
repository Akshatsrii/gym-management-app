import paymentModel from "../db/models/PaymentModel.js";
import PlansModel from "../db/models/PlansModel.js";
import UserModel from "../db/models/UserModel.js";
import AppError from "../utils/AppError.js";

const VALID_METHODS = new Set(["UPI", "CASH"]);

/**
 * Pure domain helper: computes amount already paid in the current billing cycle
 * for `planId` (walking newest-to-oldest payments until a completed cycle or
 * different plan is reached).
 */
export function calculateCyclePaid(existingPayments = [], planId, isRenewal = false) {
    if (isRenewal) return 0;

    let alreadyPaid = 0;
    for (const payment of existingPayments) {
        if (String(payment.plan) !== String(planId)) break;
        if (Number(payment.remainingAmount) === 0) break;
        alreadyPaid += Number(payment.amountPaid || 0);
    }
    return alreadyPaid;
}

/**
 * Independent Payment Domain Service (decoupled from Express req/res).
 * Dependencies are constructor-injected with defaults for easy testing & swaps.
 */
class PaymentService {
    constructor(
        paymentRepo = paymentModel,
        userRepo = UserModel,
        planRepo = PlansModel
    ) {
        this.paymentRepo = paymentRepo;
        this.userRepo = userRepo;
        this.planRepo = planRepo;
    }

    async createPayment(paymentDetails) {
        if (!paymentDetails) return null;
        return this.paymentRepo.create(paymentDetails);
    }

    async getAllPayments() {
        return this.paymentRepo.find();
    }

    async getPaymentsByUserId(userId) {
        if (!userId) {
            throw new AppError("User ID is required", 400);
        }
        return this.paymentRepo.findByUserId(userId);
    }

    async recordMemberPayment({
        userId,
        amount,
        type,
        createdBy = null,
        isRenewal = false,
    }) {
        const paymentAmount = Number(amount);
        if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) {
            throw new AppError(
                "Please provide a valid payment amount",
                400,
                "amount"
            );
        }

        const paymentMethod = String(type || "CASH").trim().toUpperCase();
        if (!VALID_METHODS.has(paymentMethod)) {
            throw new AppError(
                "Payment method must be UPI or CASH",
                400,
                "mode"
            );
        }

        const user = await this.userRepo.findById(userId);
        if (!user) {
            throw new AppError("User not found", 404);
        }

        const planId = user.plan?._id || user.plan;
        if (!planId) {
            throw new AppError("User has no assigned plan", 400);
        }

        const plan = await this.planRepo.findById(planId);
        if (!plan) {
            throw new AppError("Plan not found", 404);
        }
        if (!plan.isActive) {
            throw new AppError("This plan is inactive", 400);
        }

        const price = Number(plan.price);
        if (!Number.isFinite(price) || price < 0) {
            throw new AppError("Invalid plan price", 400);
        }

        const existingPayments = await this.paymentRepo.findByUserId(userId);
        const alreadyPaid = calculateCyclePaid(
            existingPayments,
            planId,
            Boolean(isRenewal)
        );
        const remainingAmount = price - (alreadyPaid + paymentAmount);

        if (remainingAmount < 0) {
            throw new AppError(
                "Payment cannot exceed remaining plan due",
                400,
                "amount"
            );
        }

        const status = remainingAmount === 0 ? "completed" : "pending";

        return this.paymentRepo.create({
            user: userId,
            plan: planId,
            amountPaid: paymentAmount,
            remainingAmount,
            createdBy,
            paymentMethod,
            status,
        });
    }
}

export { PaymentService };
export default new PaymentService();
