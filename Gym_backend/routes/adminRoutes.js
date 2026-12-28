import adminController from "../Controllers/adminController.js";
import express from "express";

const router = express.Router();
router.post("/admin/create", adminController.createadmin);
router.post("/admin/signup", adminController.createadmin);
router.post("/admin/register", adminController.createadmin);
router.post("/admin/login", adminController.AdminLogin);

export default router;
