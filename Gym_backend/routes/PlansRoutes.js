import express from "express";
import PlansController from "../Controllers/PlansController.js";
import isAdmin from "../middlewares/isAdmin.js";
const router=express.Router();
router.post("/addPlan",isAdmin,PlansController.createPlan);
router.get("/plans",isAdmin,PlansController.getPlans);
router.post("/updatePlan",isAdmin,PlansController.updatePlan);
router.delete("/deleterPlan",isAdmin,PlansController.deletePlan);
export default router;