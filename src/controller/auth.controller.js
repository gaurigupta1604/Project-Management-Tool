import {User} from '../models/user.model.js';
import {ApiResponse} from '../utils/api-response.js';
import {asyncHandler} from '../utils/async-handler.js';
import {ApiError} from '../utils/api-errors.js';
import {sendEmail} from '../utils/mail.js';
import { emailVerificationMailgenContent } from "../utils/mail.js";


const generateAccessAndRefreshToken=async(userId)=>{
    try{
        const user=await User.findById(userId);
        const accessToken=user.generateAccessToken();
        const refreshToken=user.generateRefreshToken();
        user.refreshToken=refreshToken;//goimg to DB
        await user.save({validateBeforeSave:false});
        return {accessToken,refreshToken};
    }catch(error){
        throw new ApiError(500,"Error while generating access and refresh token");
    }
}

const registerUser=asyncHandler(async(req,res)=>{
    const {username,email,password,fullName,role}=req.body;
    const existingUser=await User.findOne({
        $or:[{username},{email}]
    });
    if(existingUser){
        throw new ApiError(409,"User already exists");
    }
    const user=await User.create({
        username,
        email,
        fullName,
        password,
        isEmailVerified:false
    });
    const{unHashedToken,hashedToken,tokenExpiry} =
    user.generateTemporaryToken();
    user.emailVerificationToken=hashedToken;
    user.emailVerificationTokenExpiry=tokenExpiry;
    await user.save({validateBeforeSave:false});

    await sendEmail({
        email:user?.email,
        subject:"Email Verification - Project Management",
        mailgenContent:emailVerificationMailgenContent(
            user.username,
            `${req.protocol}://${req.get("host")}/api/auth/verify-email?token=${unHashedToken}`
        )
    });
    await User.findById(user._id).select("-password -__v -refreshToken -forgotPasswordToken -forgotPasswordTokenExpiry -emailVerificationToken -emailVerificationTokenExpiry");//dont want
    if(!user){
        throw new ApiError(500,"User registration failed");
    }
    return res
    .status(201)
    .json(
        new ApiResponse(
            201,"User registered successfully. Please verify your email to activate your account.",null
        ));
});

export {registerUser};