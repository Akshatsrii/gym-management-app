import { randomUUID } from "node:crypto";
import { pool } from "../connection/db_connection.js";

const columns = `
    id AS "_id",
    user_id AS "userId",
    channel,
    type,
    status,
    delivery_mode AS "deliveryMode",
    recipient,
    subject,
    message,
    error_message AS "errorMessage",
    created_at AS "createdAt"
`;

const NotificationModel = {
    async createLog(logData) {
        const { rows } = await pool.query(
            `INSERT INTO notification_logs
                (id, user_id, channel, type, status, delivery_mode, recipient, subject, message, error_message)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
             RETURNING ${columns}`,
            [
                randomUUID(),
                String(logData.userId),
                logData.channel,
                logData.type,
                logData.status,
                logData.deliveryMode,
                logData.recipient || "",
                logData.subject || "",
                logData.message || "",
                logData.errorMessage || null,
            ]
        );
        return rows[0];
    },

    async findRecent(limit = 25) {
        const { rows } = await pool.query(
            `SELECT ${columns}
             FROM notification_logs
             ORDER BY created_at DESC
             LIMIT $1`,
            [Math.max(1, Math.min(100, Number(limit) || 25))]
        );
        return rows;
    },

    async findByUserId(userId, limit = 20) {
        const { rows } = await pool.query(
            `SELECT ${columns}
             FROM notification_logs
             WHERE user_id = $1
             ORDER BY created_at DESC
             LIMIT $2`,
            [String(userId), Math.max(1, Math.min(100, Number(limit) || 20))]
        );
        return rows;
    },
};

export default NotificationModel;
