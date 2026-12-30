import userServices from "../Services/UserServices.js";
import sortingServices from "../Services/SortingServices.js";
class UserController {
    async createUser(req, res) {
        try {
            const userData = req.body;
            if(!userData.name || !userData.email || !userData.Mobile || !userData.DateOfBirth) {
                return res.status(400).json({ message: "Missing required fields" });
            }
            const user = await userServices.createUser(userData);
            res.status(201).json(user);
        } catch (error) {
            res.status(500).json({ message: error.message });
        }
    }
    async getUserById(req, res) {
        try {
            const userId = req.params.id;
            const user = await userServices.getUserById(userId);
            if (!user) {
                return res.status(404).json({ message: "User not found" });
            }
            res.status(200).json(user);
        } catch (error) {
            res.status(500).json({ message: error.message });
        }
    }
    async getAllUsers(req, res) {
        try {
            const page = parseInt(req.query.page) || 1;
            const limit = parseInt(req.query.limit) || 10;
            const users = await userServices.getAllUsers(page, limit);
            const totalPages = await userServices.totalPages(limit);
            res.status(200).json({ users, totalPages });
        } catch (error) {
            res.status(500).json({ message: error.message });
        }
}
async updateUser(req, res) {
        try {
            const userId = req.params.id;
            const updateData = req.body;
            const updatedUser = await userServices.updateUser(userId, updateData);
            if (!updatedUser) {
                return res.status(404).json({ message: "User not found" });
            }
            res.status(200).json(updatedUser);
        } catch (error) {
            res.status(500).json({ message: error.message });
        }
    }
    async updateDietPlan(req, res) {
        try {
            const userId = req.params.id;
            const dietPayload = req.body?.dietPlan || req.body || {};
            const updatedUser = await userServices.updateDietPlan(userId, dietPayload);
            if (!updatedUser) {
                return res.status(404).json({ message: "User not found" });
            }
            res.status(200).json({
                success: true,
                message: "Diet plan saved successfully",
                data: updatedUser,
            });
        } catch (error) {
            res.status(500).json({ message: error.message });
        }
    }
    async deleteUser(req, res) {
        try {
            const userId = req.params.id;
            const deletedUser = await userServices.deleteUser(userId);
            if (!deletedUser) {
                return res.status(404).json({ message: "User not found" });
            }
            res.status(200).json({ message: "User deleted successfully" });
        } catch (error) {
            res.status(500).json({ message: error.message });
        }
    }
    async sortUsersByDateOfJoining(req, res) {
        try {
            const order = req.query.order === "desc" ? -1 : 1;
            const page = parseInt(req.query.page) || 1;
            const limit = parseInt(req.query.limit) || 10;
            const users = await sortingServices.sortUsersByDateOfJoining(page, limit, order);
            res.status(200).json(users);
        } catch (error) {
            res.status(500).json({ message: error.message });
        }
}
    async sortUsersByAge(req, res) {
        try {
            const order = req.query.order === "desc" ? -1 : 1;
            const page = parseInt(req.query.page) || 1;
            const limit = parseInt(req.query.limit) || 10;
            const users = await sortingServices.sortUsersByAge(page, limit, order);
            res.status(200).json(users);
        } catch (error) {
            res.status(500).json({ message: error.message });
        }
    }
}

export default new UserController();