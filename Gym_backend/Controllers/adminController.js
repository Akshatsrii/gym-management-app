import AdminServices from "../Services/AdminServices.js";
import AppError from "../utils/AppError.js";

function handleControllerError(res, error) {
    if (error instanceof AppError) {
        const payload = { message: error.message };
        if (error.field) payload.field = error.field;
        return res.status(error.statusCode).json(payload);
    }
    return res.status(500).json({ message: error.message });
}

/**
 * Thin HTTP adapter for Admin Authentication (Signup & Login).
 * All business rules, hashing, and JWT issuance live in AdminServices.
 */
class AdminController {
    async createadmin(req, res) {
        try {
            const authResult = await AdminServices.signupAdmin(req.body || {});
            res.cookie("token", authResult.token);
            return res.status(201).json(authResult);
        } catch (error) {
            return handleControllerError(res, error);
        }
    }

    async AdminLogin(req, res) {
        try {
            const authResult = await AdminServices.loginAdmin(req.body || {});
            res.cookie("token", authResult.token);
            return res.status(200).json(authResult);
        } catch (error) {
            return handleControllerError(res, error);
        }
    }
}

export default new AdminController();
