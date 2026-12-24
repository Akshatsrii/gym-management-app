import { randomUUID } from "node:crypto";
import { pool } from "../connection/db_connection.js";
import toPlanDTO from "../dtos/PlanDTO.js";

const columns = `
    id AS "_id", name, duration, duration_type AS "durationType",
    price, is_active AS "isActive", created_at AS "createdAt",
    updated_at AS "updatedAt"
`;

const PlanModel = {
    async create(planData) {
        const { rows } = await pool.query(
            `INSERT INTO plans (id, name, duration, duration_type, price, is_active)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING ${columns}`,
            [
                randomUUID(),
                planData.name,
                planData.duration,
                planData.durationType || "month",
                planData.price,
                planData.isActive === undefined ? true : planData.isActive,
            ]
        );
        return toPlanDTO(rows[0]);
    },

    async findById(planId) {
        const { rows } = await pool.query(
            `SELECT ${columns} FROM plans WHERE id = $1`,
            [planId]
        );
        return toPlanDTO(rows[0]);
    },

    async find() {
        const { rows } = await pool.query(
            `SELECT ${columns} FROM plans ORDER BY created_at DESC`
        );
        return rows.map(toPlanDTO);
    },

    async findByIdAndUpdate(planId, updateData) {
        const fields = {
            name: "name",
            duration: "duration",
            durationType: "duration_type",
            price: "price",
            isActive: "is_active",
        };
        const assignments = [];
        const values = [];

        for (const [key, column] of Object.entries(fields)) {
            if (Object.hasOwn(updateData, key)) {
                values.push(updateData[key]);
                assignments.push(`${column} = $${values.length}`);
            }
        }

        if (!assignments.length) return this.findById(planId);

        values.push(planId);
        const { rows } = await pool.query(
            `UPDATE plans SET ${assignments.join(", ")}, updated_at = NOW()
             WHERE id = $${values.length} RETURNING ${columns}`,
            values
        );
        return toPlanDTO(rows[0]);
    },

    async findByIdAndDelete(planId) {
        const { rows } = await pool.query(
            `DELETE FROM plans WHERE id = $1 RETURNING ${columns}`,
            [planId]
        );
        return toPlanDTO(rows[0]);
    },
};

export default PlanModel;
