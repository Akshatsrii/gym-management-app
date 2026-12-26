import UserModel from "../db/models/UserModel.js";

class UserService {
    async createUser(userData) {
        return UserModel.create(userData);
    }
    async getUserById(userId) {
        return UserModel.findById(userId);
    }
    async getAllUsers(page, limit) {
        return UserModel.find({ offset: (page - 1) * limit, limit });
    }
    async totalPages(limit) {
        const count = await UserModel.count();
        return Math.ceil(count / limit);
    }
    async updateUser(userId, updateData) {
        return UserModel.findByIdAndUpdate(userId, updateData);
    }
    async deleteUser(userId) {
        return UserModel.findByIdAndDelete(userId);
    }
    async find() {
        return UserModel.find();
    }
    async findByName(name){
        if(!name) return null;
        return UserModel.findUserByName(name);
    }
}
export default  new UserService();