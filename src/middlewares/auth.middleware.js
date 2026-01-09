import {User} from "../models/user.model.js";
import { asyncHandler } from "../utils/async-handler.js";
import { ApiError } from "../utils/api-errors.js";
import jwt from "jsonwebtoken";


export const verifyJWT = asyncHandler(async (req, res, next) => {
    const token = req.cookies?.accessToken || req.get("Authorization")?.replace("Bearer ", "");
    if (!token) {
        throw new ApiError(401, "Unauthorized: No token provided");
    }
    try{
        const decodedToken = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
        const user= await User.findById(decodedToken?._id)
        .select("-password -__v -refreshToken -forgotPasswordToken -forgotPasswordTokenExpiry -emailVerificationToken -emailVerificationTokenExpiry");
        if (!user) {
            throw new ApiError(401, "Invalid token: User not found");
        }
        req.user = user;
        next();
    }
    catch(error){
        throw new ApiError(401,"Invalid or expired token");
    }
});