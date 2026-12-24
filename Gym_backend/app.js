import express from "express";
import { connectDB } from "./db/connection/db_connection.js";
import userRoutes from "./routes/userRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import planRoutes from "./routes/PlansRoutes.js";
import paymentRoutes from"./routes/PaymentRoutes.js";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";
dotenv.config();
const app = express();
app.use(express.json());
app.use(cookieParser());
app.use(express.urlencoded({ extended: true }));
app.use("/api", userRoutes);
app.use("/api", adminRoutes);
app.use("/api",planRoutes);
app.use("/api",paymentRoutes);

const startServer = async () => {
    await connectDB();
    app.listen(process.env.PORT || 3000, () => {
        console.log(`Server is running on port ${process.env.PORT || 3000}`);
    });
};

startServer();