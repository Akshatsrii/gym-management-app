import paymentModel from "../db/models/PaymentModel.js";

class PaymentService{

     async createPayment(paymentDetails){
        if(!paymentDetails){
            return null;
        }
        return paymentModel.create(paymentDetails);
     }

     async getAllPayments(){
        return paymentModel.find();
     }

     async getPaymentsByUserId(userId){
        return paymentModel.findByUserId(userId);
     }
     
}
export default new PaymentService();