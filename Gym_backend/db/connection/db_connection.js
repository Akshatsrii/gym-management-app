import dotenv from "dotenv";
import pg from "pg";

dotenv.config();

const { Pool } = pg;
const pool = new Pool({
    connectionString: process.env.DATABASE_URL || "postgresql://postgres:postgres@localhost:5432/gym_management",
    ssl: process.env.PGSSL === "true" ? true : undefined,
});

const initializeSchema = async () => {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS admins (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            password TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'admin' CHECK (role = 'admin'),
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS plans (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL UNIQUE,
            duration INTEGER NOT NULL,
            duration_type TEXT NOT NULL DEFAULT 'month'
                CHECK (duration_type IN ('day', 'month', 'year')),
            price NUMERIC(12, 2) NOT NULL CHECK (price >= 0),
            is_active BOOLEAN NOT NULL DEFAULT TRUE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            mobile TEXT NOT NULL,
            date_of_birth DATE NOT NULL,
            date_of_joining DATE NOT NULL DEFAULT CURRENT_DATE,
            plan_id TEXT,
            diet_plan JSONB NOT NULL DEFAULT '{"breakfast":"","lunch":"","snack":"","dinner":"","notes":""}'::jsonb,
            created_by TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        ALTER TABLE users
            ADD COLUMN IF NOT EXISTS diet_plan JSONB NOT NULL DEFAULT '{"breakfast":"","lunch":"","snack":"","dinner":"","notes":""}'::jsonb;

        CREATE TABLE IF NOT EXISTS payments (
            id TEXT PRIMARY KEY,
            amount_paid NUMERIC(12, 2) NOT NULL CHECK (amount_paid >= 0),
            remaining_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (remaining_amount >= 0),
            payment_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            payment_method TEXT NOT NULL DEFAULT 'CASH' CHECK (payment_method IN ('UPI', 'CASH')),
            status TEXT NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending', 'completed', 'failed')),
            user_id TEXT NOT NULL,
            plan_id TEXT,
            created_by TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS notification_logs (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'gmail')),
            type TEXT NOT NULL CHECK (type IN ('payment_reminder', 'diet_plan', 'plan_summary', 'complete_summary')),
            status TEXT NOT NULL CHECK (status IN ('sent', 'deeplink', 'failed')),
            delivery_mode TEXT NOT NULL CHECK (delivery_mode IN ('smtp', 'whatsapp_cloud_api', 'deeplink', 'skipped')),
            recipient TEXT NOT NULL,
            subject TEXT NOT NULL DEFAULT '',
            message TEXT NOT NULL,
            error_message TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE INDEX IF NOT EXISTS users_plan_id_idx ON users(plan_id);
        CREATE INDEX IF NOT EXISTS payments_user_id_idx ON payments(user_id);
        CREATE INDEX IF NOT EXISTS notification_logs_user_id_idx ON notification_logs(user_id);
    `);
};

const connectDB = async () => {
    try {
        await pool.query("SELECT 1");
        await initializeSchema();
        console.log("PostgreSQL connected and schema ready");
    } catch (error) {
        console.error(`Database connection error: ${error.message}`);
        process.exit(1);
    }
};

export { connectDB, pool };
