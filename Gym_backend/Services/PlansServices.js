import planModel from "../db/models/PlansModel.js";

class PlanService {
    async createPlan(planData) {
        const plan = await planModel.create(planData);
        return plan;
    }
    async getPlanById(planId) {
        const plan = await planModel.findById(planId);
        return plan;
    }
    async getAllPlans() {
        const plans = await planModel.find();
        return plans;
    }
    async updatePlan(planId, updateData) {
        const updatedPlan = await planModel.findByIdAndUpdate(planId, updateData, { new: true });
        return updatedPlan;
    }
    async deletePlan(planId) {
        const deletedPlan = await planModel.findByIdAndDelete(planId);
        return deletedPlan;
    }
}

export default new PlanService();
