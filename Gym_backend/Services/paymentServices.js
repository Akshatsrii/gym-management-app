import paymentModel from "../db/models/PaymentModel.js";

class PaymentService{

     async createPayment(paymentDetails){
        if(!paymentDetails){
            return null;
        }
        return paymentModel.create(paymentDetails);
     }
     
}
export default new PaymentService();