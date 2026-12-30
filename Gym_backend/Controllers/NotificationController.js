import NotificationService from "../Services/notificationServices.js";
import AppError from "../utils/AppError.js";

function handleNotificationError(res, error) {
    if (error instanceof AppError) {
        const payload = {
            success: false,
            message: error.message,
        };
        if (error.field) payload.field = error.field;
        return res.status(error.statusCode).json(payload);
    }

    console.error("Notification Error:", error);
    return res.status(500).json({
        success: false,
        message: error.message || "Notification automation failed",
    });
}

class NotificationController {
    async getStatus(req, res) {
        try {
            const limit = Number(req.query?.limit) || 20;
            const status = await NotificationService.getStatus(limit);
            return res.status(200).json({ success: true, data: status });
        } catch (error) {
            return handleNotificationError(res, error);
        }
    }

    async sendToMember(req, res) {
        try {
            const outcome = await NotificationService.sendToMember({
                userId: req.params.id,
                type: req.body?.type || "payment_reminder",
                channels: req.body?.channels || ["whatsapp"],
                customMessage: req.body?.customMessage,
            });
            return res.status(200).json({
                success: true,
                message: "Notification processed",
                data: outcome,
            });
        } catch (error) {
            return handleNotificationError(res, error);
        }
    }

    async sendBulkReminders(req, res) {
        try {
            const summary = await NotificationService.sendBulkReminders({
                filter: req.body?.filter || "due_or_expiring",
                channels: req.body?.channels || ["gmail"],
                type: req.body?.type || "payment_reminder",
            });
            return res.status(200).json({
                success: true,
                message: `Processed ${summary.totalTargeted} member reminders`,
                data: summary,
            });
        } catch (error) {
            return handleNotificationError(res, error);
        }
    }
}

export default new NotificationController();
