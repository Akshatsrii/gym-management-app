import bcrypt from "bcrypt";
import { randomUUID } from "node:crypto";
import { pool } from "../connection/db_connection.js";
import toAdminDTO from "../dtos/AdminDTO.js";

const columns = `
    id AS "_id", name, email, password, role,
    created_at AS "createdAt", updated_at AS "updatedAt"
`;

const AdminModel = {
    async create(adminData) {
        const password = await bcrypt.hash(adminData.password, 10);
        const { rows } = await pool.query(
            `INSERT INTO admins (id, name, email, password)
             VALUES ($1, $2, $3, $4)
             RETURNING ${columns}`,
            [randomUUID(), adminData.name, adminData.email, password]
        );
        return toAdminDTO(rows[0]);
    },

    async findOne({ email }) {
        const { rows } = await pool.query(
            `SELECT ${columns} FROM admins WHERE email = $1`,
            [email]
        );
        return toAdminDTO(rows[0], true);
    },

    async findByIdAndUpdate(adminId, updateData) {
        const fields = { name: "name", email: "email", role: "role" };
        const assignments = [];
        const values = [];

        for (const [key, column] of Object.entries(fields)) {
            if (Object.hasOwn(updateData, key)) {
                values.push(updateData[key]);
                assignments.push(`${column} = $${values.length}`);
            }
        }

        if (Object.hasOwn(updateData, "password")) {
            values.push(await bcrypt.hash(updateData.password, 10));
            assignments.push(`password = $${values.length}`);
        }

        if (!assignments.length) {
            const { rows } = await pool.query(
                `SELECT ${columns} FROM admins WHERE id = $1`,
                [adminId]
            );
            return toAdminDTO(rows[0]);
        }

        values.push(adminId);
        const { rows } = await pool.query(
            `UPDATE admins SET ${assignments.join(", ")}, updated_at = NOW()
             WHERE id = $${values.length} RETURNING ${columns}`,
            values
        );
        return toAdminDTO(rows[0]);
    },
};

export default AdminModel;
