import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import AdminServices from "../Services/AdminServices.js";

class AdminController {
    async createadmin(req, res) {
        try {
            const adminDetails = req.body;
            if (!adminDetails.email || !adminDetails.name || !adminDetails.password) {
                return res.status(400).json({ message: "Name, email, and password are required" });
            }

            await AdminServices.createAdmin(adminDetails);
            return res.status(201).json({ message: "Admin created successfully" });
        } catch (error) {
            return res.status(500).json({ message: error.message });
        }
    }

    async AdminLogin(req, res) {
        try {
            const { email, password } = req.body;
            if (!email || !password) {
                return res.status(400).json({ message: "Email and password are required" });
            }

            const admin = await AdminServices.getAdminByEmail(email);
            if (!admin || !(await bcrypt.compare(password, admin.password))) {
                return res.status(401).json({ message: "Invalid email or password" });
            }

            if (!process.env.JWT_SECRET) {
                return res.status(500).json({ message: "JWT_SECRET is not configured" });
            }

            const token = jwt.sign(
                { sub: admin._id.toString(), role: admin.role },
                process.env.JWT_SECRET,
                { expiresIn: "1d" }
            );
            res.cookie("token",token);
            return res.status(200).json({
                token,
                admin: {
                    id: admin._id,
                    name: admin.name,
                    email: admin.email,
                    role: admin.role,
                },
            });
        } catch (error) {
            return res.status(500).json({ message: error.message });
        }
    }
    
}

export default new AdminController();
