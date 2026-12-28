import jwt from "jsonwebtoken";

export default function isAdmin(req, res, next) {
    try {
        if (!process.env.JWT_SECRET) {
            return res.status(500).json({ message: "JWT_SECRET is not configured" });
        }

        const authHeader = req.headers.authorization;
        const bearerToken =
            typeof authHeader === "string" && authHeader.startsWith("Bearer ")
                ? authHeader.slice(7).trim()
                : null;
        const token = bearerToken || req.cookies?.token;

        if (!token) {
            return res.status(401).json({ message: "Authentication token is missing" });
        }

        const verified = jwt.verify(token, process.env.JWT_SECRET);
        if (verified.role !== "admin") {
            return res.status(403).json({ message: "User is unauthorized" });
        }

        req.user = verified;
        req.admin = { _id: verified.sub, role: verified.role };
        next();
    } catch {
        return res.status(401).json({ message: "Invalid or expired token" });
    }
}
