import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import AdminModel from "../db/models/AdminModel.js";
import AppError from "../utils/AppError.js";

/**
 * Independent Admin Authentication & Account Service.
 * Signup and Login logic live here, isolated from HTTP transport (Express req/res).
 */
class AdminService {
    constructor(adminRepo = AdminModel) {
        this.adminRepo = adminRepo;
    }

    issueToken(admin) {
        if (!process.env.JWT_SECRET) {
            throw new AppError("JWT_SECRET is not configured", 500);
        }
        return jwt.sign(
            { sub: admin._id.toString(), role: admin.role },
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );
    }

    formatAuthResponse(admin, token) {
        return {
            token,
            admin: {
                id: admin._id,
                name: admin.name,
                email: admin.email,
                role: admin.role,
            },
        };
    }

    async signupAdmin({ name, email, password }) {
        const cleanName = String(name || "").trim();
        const cleanEmail = String(email || "").trim().toLowerCase();
        const rawPassword = String(password || "");

        if (!cleanName || !cleanEmail || !rawPassword) {
            throw new AppError("Name, email, and password are required", 400);
        }

        if (rawPassword.length < 6) {
            throw new AppError(
                "Password must be at least 6 characters",
                400,
                "password"
            );
        }

        const existing = await this.adminRepo.findOne({ email: cleanEmail });
        if (existing) {
            throw new AppError(
                "An admin account with this email already exists",
                409,
                "email"
            );
        }

        const admin = await this.adminRepo.create({
            name: cleanName,
            email: cleanEmail,
            password: rawPassword,
        });

        const token = this.issueToken(admin);
        return this.formatAuthResponse(admin, token);
    }

    async loginAdmin({ email, password }) {
        const cleanEmail = String(email || "").trim().toLowerCase();
        const rawPassword = String(password || "");

        if (!cleanEmail || !rawPassword) {
            throw new AppError("Email and password are required", 400);
        }

        const admin = await this.adminRepo.findOne({ email: cleanEmail });
        if (!admin || !(await bcrypt.compare(rawPassword, admin.password))) {
            throw new AppError("Invalid email or password", 401);
        }

        const token = this.issueToken(admin);
        return this.formatAuthResponse(admin, token);
    }

    async createAdmin(adminData) {
        return this.adminRepo.create(adminData);
    }

    async getAdminByEmail(email) {
        return this.adminRepo.findOne({ email });
    }

    async updatePassword(adminId, newPassword) {
        return this.adminRepo.findByIdAndUpdate(
            adminId,
            { password: newPassword },
            { new: true }
        );
    }

    async updateAdmin(adminId, updateData) {
        return this.adminRepo.findByIdAndUpdate(adminId, updateData, { new: true });
    }
}

export { AdminService };
export default new AdminService();
