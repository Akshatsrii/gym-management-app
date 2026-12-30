import { randomUUID } from "node:crypto";
import { pool } from "../connection/db_connection.js";
import toUserDTO, { normalizeDietPlan } from "../dtos/UserDTO.js";

const selection = `
    SELECT u.id AS "_id", u.name, u.email, u.mobile AS "Mobile",
        u.date_of_birth AS "DateOfBirth", u.date_of_joining AS "DateOfJoining",
        u.plan_id AS plan, u.diet_plan AS "dietPlan", u.created_by AS "createdBy",
        u.created_at AS "createdAt", u.updated_at AS "updatedAt",
        COALESCE(array_agg(p.id) FILTER (WHERE p.id IS NOT NULL), ARRAY[]::TEXT[]) AS payments
    FROM users u
    LEFT JOIN payments p ON p.user_id = u.id
`;

const UserModel = {
    async create(userData) {
        const dietPlan = normalizeDietPlan(userData.dietPlan);
        const { rows } = await pool.query(
            `INSERT INTO users
                (id, name, email, mobile, date_of_birth, date_of_joining, plan_id, diet_plan, created_by)
             VALUES ($1, $2, $3, $4, $5, COALESCE($6, CURRENT_DATE), $7, $8::jsonb, $9)
             RETURNING id AS "_id", name, email, mobile AS "Mobile",
                date_of_birth AS "DateOfBirth", date_of_joining AS "DateOfJoining",
                plan_id AS plan, diet_plan AS "dietPlan", created_by AS "createdBy",
                created_at AS "createdAt", updated_at AS "updatedAt"`,
            [
                randomUUID(),
                userData.name,
                userData.email,
                userData.Mobile,
                userData.DateOfBirth,
                userData.DateOfJoining || null,
                userData.plan?._id || userData.plan || null,
                JSON.stringify(dietPlan),
                userData.createdBy?._id || userData.createdBy || null,
            ]
        );
        return toUserDTO({ ...rows[0], payments: [] });
    },

    async findById(userId) {
        const { rows } = await pool.query(
            `${selection} WHERE u.id = $1 GROUP BY u.id`,
            [userId]
        );
        return toUserDTO(rows[0]);
    },

    async find({ offset = 0, limit } = {}) {
        const values = [];
        let pagination = "";
        if (Number.isInteger(limit)) {
            values.push(limit);
            pagination += ` LIMIT $${values.length}`;
        }
        if (Number.isInteger(offset)) {
            values.push(offset);
            pagination += ` OFFSET $${values.length}`;
        }
        const { rows } = await pool.query(
            `${selection} GROUP BY u.id ORDER BY u.created_at DESC${pagination}`,
            values
        );
        return rows.map(toUserDTO);
    },

    async count() {
        const { rows } = await pool.query("SELECT COUNT(*)::INTEGER AS count FROM users");
        return rows[0].count;
    },

    async findByIdAndUpdate(userId, updateData) {
        const fields = {
            name: "name",
            email: "email",
            Mobile: "mobile",
            DateOfBirth: "date_of_birth",
            DateOfJoining: "date_of_joining",
            plan: "plan_id",
            dietPlan: "diet_plan",
            createdBy: "created_by",
        };
        const assignments = [];
        const values = [];

        for (const [key, column] of Object.entries(fields)) {
            if (Object.hasOwn(updateData, key)) {
                if (key === "dietPlan") {
                    values.push(JSON.stringify(normalizeDietPlan(updateData[key])));
                    assignments.push(`${column} = $${values.length}::jsonb`);
                } else {
                    const value = ["plan", "createdBy"].includes(key)
                        ? updateData[key]?._id || updateData[key] || null
                        : updateData[key];
                    values.push(value);
                    assignments.push(`${column} = $${values.length}`);
                }
            }
        }

        if (assignments.length) {
            values.push(userId);
            await pool.query(
                `UPDATE users SET ${assignments.join(", ")}, updated_at = NOW()
                 WHERE id = $${values.length}`,
                values
            );
        }
        return this.findById(userId);
    },

    async findByIdAndDelete(userId) {
        const existing = await this.findById(userId);
        if (!existing) return null;
        await pool.query("DELETE FROM users WHERE id = $1", [userId]);
        return existing;
    },
};

export default UserModel;
