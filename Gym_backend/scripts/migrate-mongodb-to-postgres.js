import { MongoClient } from "mongodb";
import { connectDB, pool } from "../db/connection/db_connection.js";

const mongoUri = process.env.MONGO_URI;
const mongoDatabase = process.env.MONGO_DB;

const getId = (value) => value === null || value === undefined ? null : String(value);
const sqlDate = (value) => value ? new Date(value).toISOString().slice(0, 10) : null;
const sqlTimestamp = (value) => value ? new Date(value) : null;

const runMigration = async () => {
    if (!mongoUri || !mongoDatabase) {
        throw new Error("Set MONGO_URI and MONGO_DB before running the migration.");
    }

    await connectDB();

    const mongo = new MongoClient(mongoUri);
    const client = await pool.connect();

    try {
        await mongo.connect();
        const source = mongo.db(mongoDatabase);
        const targetCounts = await client.query(`
            SELECT
                (SELECT COUNT(*) FROM admins) +
                (SELECT COUNT(*) FROM plans) +
                (SELECT COUNT(*) FROM users) +
                (SELECT COUNT(*) FROM payments) AS count
        `);
        if (Number(targetCounts.rows[0].count) > 0) {
            throw new Error("PostgreSQL target tables must be empty before migration.");
        }

        await client.query("BEGIN");

        for await (const admin of source.collection("admins").find()) {
            await client.query(
                `INSERT INTO admins (id, name, email, password, role, created_at, updated_at)
                 VALUES ($1, $2, $3, $4, $5, COALESCE($6, NOW()), COALESCE($7, NOW()))`,
                [
                    getId(admin._id), admin.name, admin.email, admin.password,
                    admin.role || "admin", sqlTimestamp(admin.createdAt), sqlTimestamp(admin.updatedAt),
                ]
            );
        }

        for await (const plan of source.collection("plans").find()) {
            await client.query(
                `INSERT INTO plans
                    (id, name, duration, duration_type, price, is_active, created_at, updated_at)
                 VALUES ($1, $2, $3, $4, $5, $6, COALESCE($7, NOW()), COALESCE($8, NOW()))`,
                [
                    getId(plan._id), plan.name, plan.duration, plan.durationType || "month",
                    plan.price, plan.isActive ?? true, sqlTimestamp(plan.createdAt), sqlTimestamp(plan.updatedAt),
                ]
            );
        }

        for await (const user of source.collection("users").find()) {
            await client.query(
                `INSERT INTO users
                    (id, name, email, mobile, date_of_birth, date_of_joining, plan_id, created_by,
                     created_at, updated_at)
                 VALUES ($1, $2, $3, $4, $5, COALESCE($6, CURRENT_DATE), $7, $8,
                         COALESCE($9, NOW()), COALESCE($10, NOW()))`,
                [
                    getId(user._id), user.name, user.email, user.Mobile,
                    sqlDate(user.DateOfBirth), sqlDate(user.DateOfJoining),
                    getId(user.plan), getId(user.createdBy),
                    sqlTimestamp(user.createdAt), sqlTimestamp(user.updatedAt),
                ]
            );
        }

        for await (const payment of source.collection("payments").find()) {
            await client.query(
                `INSERT INTO payments
                    (id, amount_paid, remaining_amount, payment_date, payment_method, status,
                     user_id, plan_id, created_by, created_at, updated_at)
                 VALUES ($1, $2, $3, COALESCE($4, NOW()), $5, $6, $7, $8, $9,
                         COALESCE($10, NOW()), COALESCE($11, NOW()))`,
                [
                    getId(payment._id), payment.amountPaid, payment.remainingAmount ?? 0,
                    sqlTimestamp(payment.paymentDate), payment.paymentMethod || "CASH",
                    payment.status || "pending", getId(payment.user), getId(payment.plan),
                    getId(payment.createdBy), sqlTimestamp(payment.createdAt), sqlTimestamp(payment.updatedAt),
                ]
            );
        }

        await client.query("COMMIT");
        console.log("MongoDB records migrated to PostgreSQL.");
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
        await mongo.close();
    }
};

runMigration()
    .catch((error) => {
        console.error("MongoDB to PostgreSQL migration failed:", error);
        process.exitCode = 1;
    })
    .finally(() => pool.end());
