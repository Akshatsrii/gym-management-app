import jwt from "jsonwebtoken";
import cookieParser  from "cookie-parser";
export default function isAdmin(req, res, next) {
    try{
        const token =req.cookies.token;
       const verified =jwt.verify(token,process.env.JWT_SECRET);
       if(!verified.role=="admin"){
        return res.status(400).json("user is Unauthorised");
       }
       req.user=verified;
       next();
    }
    catch(e){
        return res.status(500).json({message:"token is missing / You are not authorized"});
    }
}
