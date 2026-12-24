import userServices from "../Services/UserServices.js";

class SortingServices {
    async sortUsersByDateOfJoining(page, limit, order) {
        const users = await userServices.find();
        users.sort((a, b) => {
            const dateA = new Date(a.DateOfJoining);
            const dateB = new Date(b.DateOfJoining);
            return order === 1 ? dateA - dateB : dateB - dateA;
        });
        return users;
    }
    async sortUsersByAge(page, limit, order) {
        const users = await userServices.find();
        users.sort((a, b) => {
            const ageA = a.Age;
            const ageB = b.Age;
            return order === 1 ? ageA - ageB : ageB - ageA;
        });
        return users;
    }
}
export default new SortingServices();