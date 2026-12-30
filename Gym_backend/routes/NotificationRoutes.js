import express from "express";
import NotificationController from "../Controllers/NotificationController.js";
import isAdmin from "../middlewares/isAdmin.js";

const router = express.Router();

router.get("/notifications/status", isAdmin, NotificationController.getStatus);
router.post("/notifications/send-bulk", isAdmin, NotificationController.sendBulkReminders);
router.post("/notifications/send/:id", isAdmin, NotificationController.sendToMember);

export default router;
