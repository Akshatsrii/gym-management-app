import { randomUUID } from "node:crypto";
import { pool } from "../connection/db_connection.js";
import toPaymentDTO from "../dtos/PaymentDTO.js";

const columns = `
    id AS "_id", amount_paid AS "amountPaid",
    remaining_amount AS "remainingAmount", payment_date AS "paymentDate",
    payment_method AS "paymentMethod", status, user_id AS "user",
    plan_id AS plan, created_by AS "createdBy",
    created_at AS "createdAt", updated_at AS "updatedAt"
`;

const PaymentModel = {
    async create(paymentDetails) {
        const { rows } = await pool.query(
            `INSERT INTO payments
                (id, amount_paid, remaining_amount, payment_method, status, user_id, plan_id, created_by)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             RETURNING ${columns}`,
            [
                randomUUID(),
                paymentDetails.amountPaid,
                paymentDetails.remainingAmount ?? 0,
                paymentDetails.paymentMethod || "CASH",
                paymentDetails.status || "pending",
                paymentDetails.user?._id || paymentDetails.user,
                paymentDetails.plan?._id || paymentDetails.plan,
                paymentDetails.createdBy?._id || paymentDetails.createdBy || null,
            ]
        );
        return toPaymentDTO(rows[0]);
    },

    async find() {
        const { rows } = await pool.query(
            `SELECT ${columns} FROM payments ORDER BY payment_date DESC, created_at DESC`
        );
        return rows.map(toPaymentDTO);
    },

    async findByUserId(userId) {
        const { rows } = await pool.query(
            `SELECT ${columns} FROM payments WHERE user_id = $1 ORDER BY payment_date DESC, created_at DESC`,
            [userId]
        );
        return rows.map(toPaymentDTO);
    },
};

export default PaymentModel;
