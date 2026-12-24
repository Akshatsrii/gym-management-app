import paymentModel from "../db/models/PaymentModel.js";

class PaymentService{

     createPayment(paymentDetails){
        if(!paymentDetails){
            return null;
        }
        const Payment =  paymentModel.create(paymentDetails);
        return Payment;
     }
     
}
export default new PaymentService();