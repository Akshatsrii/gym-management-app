import PlansServices from "../Services/PlansServices.js";

class PlansController {
    async createPlan(req, res) {
        try {
            const planData = req.body;
            if (!planData.name || !planData.duration || !planData.price) {
                return res.status(400).json({ message: "Missing required fields" });
            }
            const plan = await PlansServices.createPlan(planData);
            res.status(201).json(plan);
        }
        catch (error) {
            res.status(500).json({ message: error.message });
        }
    }
    async getPlans(req, res) {
        try {
            const plans = await PlansServices.getAllPlans();
            res.status(200).json(plans);
        }
        catch (error) {
            res.status(500).json({ message: error.message });
        }
    }
    async deletePlan(req, res) {
        try {
            const planId = req.params.id;
            const deletedPlan = await PlansServices.deletePlan(planId);
            if (!deletedPlan) {
                return res.status(404).json({ message: "Plan not found" });
            }
            res.status(200).json({ message: "Plan deleted successfully" });
        }
        catch (error) {
            res.status(500).json({ message: error.message });
        }
    }
    async updatePlan(req, res) {
        try {
            const planId = req.params.id;
            const updateData = req.body;
            const updatedPlan = await PlansServices.updatePlan(planId, updateData);
            res.status(200).json(updatedPlan);
        }
        catch (error) {
            res.status(500).json({ message: error.message });
        }
    }
    async getPlanById(req, res) {
        try {
            const planId = req.params.id;
            const plan = await PlansServices.getPlanById(planId);
            if (!plan) {
                return res.status(404).json({ message: "Plan not found" });
            }
            res.status(200).json(plan);
        }   
    catch (error) {
            res.status(500).json({ message: error.message });
        }
    }
}

export default new PlansController();