import userController from "../Controllers/userController.js";
import express from "express";
import isAdmin from "../middlewares/isAdmin.js"
const router = express.Router();

router.post("/user/create",userController.createUser);
router.get("/users/:id",isAdmin,userController.getUserById);
router.get("/users",isAdmin, userController.getAllUsers);
router.get("/users/sort/dateOfJoining", userController.sortUsersByDateOfJoining);
router.get("/users/sort/age", userController.sortUsersByAge);
router.put("/users/:id/diet-plan", isAdmin, userController.updateDietPlan);
router.put("/users/:id", userController.updateUser);
router.delete("/users/:id", userController.deleteUser);

export default router;