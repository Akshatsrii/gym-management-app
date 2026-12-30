import express from "express";
import { connectDB } from "./db/connection/db_connection.js";
import userRoutes from "./routes/userRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import planRoutes from "./routes/PlansRoutes.js";
import paymentRoutes from"./routes/PaymentRoutes.js";
import notificationRoutes from "./routes/NotificationRoutes.js";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";
dotenv.config();
const app = express();
app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", req.headers.origin || "*");
    res.header("Access-Control-Allow-Credentials", "true");
    res.header("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
    res.header("Access-Control-Allow-Headers", "Content-Type, Authorization");
    if (req.method === "OPTIONS") {
        return res.sendStatus(204);
    }
    next();
});
app.use(express.json());
app.use(cookieParser());
app.use(express.urlencoded({ extended: true }));
app.get("/api/health", (_req, res) => {
    res.status(200).json({ ok: true, service: "lean-and-fit-gym-api" });
});
app.use("/api", userRoutes);
app.use("/api", adminRoutes);
app.use("/api",planRoutes);
app.use("/api",paymentRoutes);
app.use("/api", notificationRoutes);

const startServer = async () => {
    await connectDB();
    app.listen(process.env.PORT || 3000, () => {
        console.log(`Server is running on port ${process.env.PORT || 3000}`);
    });
};

startServer();