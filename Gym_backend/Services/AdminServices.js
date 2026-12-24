import AdminModel from "../db/models/AdminModel.js";


class AdminService{
    async createAdmin(adminData) {
        const admin = await AdminModel.create(adminData);
        return admin;
    }
    async getAdminByEmail(email) {
        const admin = await AdminModel.findOne({ email }).select("+password");
        return admin;
    }
    async updatePassword(adminId, newPassword) {
        const updatedAdmin = await AdminModel.findByIdAndUpdate(adminId, { password: newPassword }, { new: true });
        return updatedAdmin;
    }
    async updateAdmin(adminId, updateData) {
        const updatedAdmin = await AdminModel.findByIdAndUpdate(adminId, updateData, { new: true });
        return updatedAdmin;
    }
}

export default new AdminService();