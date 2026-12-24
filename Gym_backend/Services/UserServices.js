import UserSchema from "../db/models/userModel.js";

class UserService {
    async createUser(userData) {
        const user = await UserSchema.create(userData);
        return user;
    }
    async getUserById(userId) {
        const user = await UserSchema.findById(userId);
        return user;
    }
    async getAllUsers(page, limit) {
        const users = await UserSchema.find()
            .skip((page - 1) * limit)
            .limit(limit);
        return users;
    }
    async totalPages(limit) {
        const count = await UserSchema.countDocuments();
        return Math.ceil(count / limit);
    }
    async updateUser(userId, updateData) {
        const updatedUser = await UserSchema.findByIdAndUpdate(userId, updateData, { new: true });
        return updatedUser;
    }
    async deleteUser(userId) {
        const deletedUser = await UserSchema.findByIdAndDelete(userId);
        return deletedUser;
    }
    async find() {
        const users = await UserSchema.find();
        return users;
    }
    
}
export default  new UserService();