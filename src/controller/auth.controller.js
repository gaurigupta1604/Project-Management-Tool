import {User} from '../models/user.model.js';
import {ApiResponse} from '../utils/api-response.js';
import {asyncHandler} from '../utils/async-handler.js';
import {ApiError} from '../utils/api-errors.js';
import {sendEmail} from '../utils/mail.js';
import { emailVerificationMailgenContent } from "../utils/mail.js";
import jwt from 'jsonwebtoken';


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

const login =asyncHandler(async(req,res)=>{
    const {email,password,username}=req.body;
    if(!email ){
        throw new ApiError(400,"Email  is required");
    }
    const user=await User.findOne({email});
    if(!user){
        throw new ApiError(404,"User not found");
    }
    const isPasswordValid=await user.isPasswordValid(password);
    if(!isPasswordValid){
        throw new ApiError(401,"Invalid credentials");
    }
    const {accessToken,refreshToken} = await generateAccessAndRefreshToken(user._id);
    await User.findById(user._id).select("-password -__v -refreshToken -forgotPasswordToken -forgotPasswordTokenExpiry -emailVerificationToken -emailVerificationTokenExpiry");

    const loggedInUser=await User.findById(user._id).select("-password -__v -refreshToken -forgotPasswordToken -forgotPasswordTokenExpiry -emailVerificationToken -emailVerificationTokenExpiry");
    
    const options={
        httpOnly:true,
        secure:true,
    }
    return res
    .status(200)
    .cookie("accessToken",accessToken,options)
    .cookie("refreshToken",refreshToken,options)
    .json(
        new ApiResponse(
            200,"User logged in successfully",
            {user:loggedInUser,accessToken,refreshToken}
        )
    );
});

const logoutUser=asyncHandler(async(req,res)=>{
    await User.findByIdAndUpdate(req.user._id,{
        $set:{refreshToken:null}
    },
    {
        new:true,
    });
    const options={
        httpOnly:true,
        secure:true,
    };
    return res
    .status(200)
    .clearCookie("accessToken",options)
    .clearCookie("refreshToken",options)
    .json(
        new ApiResponse(200,"User logged out successfully",null)
    );
});

const getCurrentUser=asyncHandler(async(req,res)=>{
    return res
    .status(200)
    .json(
        new ApiResponse(200,"Current user fetched successfully",req.user)
    );
});

const verifyEmail=asyncHandler(async(req,res)=>{
    const {verificationToken}=req.params;
    if (!verificationToken){
        throw new ApiError(400,"Verification token is missing");
    }
    let hashedToken=crypto.createHash("sha256").update(verificationToken).digest("hex");
    const user= await User.findOne({
        emailVerificationToken: hashedToken,
        emailVerificationTokenExpiry:{$gt:Date.now()}//gt-greater than
    });
    if(!user){
        throw new ApiError(400,"Invalid or expired verification token");
    }
    user.emailVerificationToken=undefined;
    user.emailVerificationTokenExpiry=undefined;
    user.isEmailVerified=true;
    await user.save({validateBeforeSave:false});
    return res
    .status(200)
    .json(
        new ApiResponse(200,{isEmailVerified:true},"Email verified successfully",null)
    );
});

const resendVerificationEmail=asyncHandler(async(req,res)=>{
    const user=await User.findById(req.user?._id);
    if(!user){
        throw new ApiError(404,"User not found");
    }
    if(user.isEmailVerified){
        throw new ApiError(400,"Email is already verified");
    }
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
    return res
    .status(200)
    .json(
        new ApiResponse(
            200,"Verification email resent successfully. Please check your email.",null
        ));
});

const refreshAccessToken=asyncHandler(async(req,res)=>{
    const {incomingRefreshToken}=req.cookies.refreshToken || req.body.resfreshToken;
    if(!incomingRefreshToken){
        throw new ApiError(401,"Refresh token is missing");
    }
    try{
        const decodedToken=jwt.verify(incomingRefreshToken,process.env.REFRESH_TOKEN_SECRET);
        const user=await User.findById(decodedToken?._id);
        if(!incomingRefreshToken){
            throw new ApiError(401,"Invalid refresh token");
        }
        if (incomingRefreshToken !== user?.refreshToken){
            throw new ApiError(401,"Invalid refresh token-expired");
        }
        const options={
            httpOnly:true,
            secure:true,
        };
        const {accessToken,refreshToken:newResfreshToken}=await generateAccessAndRefreshToken(user._id);
        user.refreshToken=newResfreshToken;
        await user.save({validateBeforeSave:false});
        return res
        .status(200)
        .cookie("accessToken",accessToken,options)
        .cookie("refreshToken",newResfreshToken,options)
        .json(
            new ApiResponse(
                200,"Access token refreshed successfully",
                {accessToken,newResfreshToken}
            )
        );


    }catch(error){
        throw new ApiError(401,"Invalid refresh token");    
    }
});

const forgotPasswordRequest=asyncHandler(async(req,res)=>{
    const {email}=req.body;
    const user=await User.findOne({email});
    if(!user){
        throw new ApiError(404,"User not found");
    }
    const {unHashedToken,hashedToken,tokenExpiry} =user.generateTemporaryToken();
    user.forgotPasswordToken=hashedToken;
    user.forgotPasswordTokenExpiry=tokenExpiry;
    await user.save({validateBeforeSave:false});

    await sendEmail({
        email:user?.email,
        subject:"Password Reset Request ",
        mailgenContent:forgotPasswordMailgenContent(
            user.username,
            `${process.env.FORGOt_PASSWORD_REDIRECT_URL}/{unHashedToken}`,
        )
    });
    return res
    .status(200)
    .json(
        new ApiResponse(
            200,"Password reset email sent successfully. Please check your email.",null
        ),   
    );
});  

const resetForgotPassword=asyncHandler(async(req,res)=>{
    const {resetToken}=req.params;
    const {newPassword}=req.body;
    if(!resetToken){
        throw new ApiError(400,"Reset token is missing");
    }
    let hashedToken=crypto.createHash("sha256").update(resetToken).digest("hex");
    const user= await User.findOne({
        forgotPasswordToken: hashedToken,
        forgotPasswordTokenExpiry:{$gt:Date.now()}//gt-greater than
    });
    if(!user){
        throw new ApiError(489,"Invalid or expired reset token");
    }
    user.forgotPasswordToken=undefined;
    user.forgotPasswordTokenExpiry=undefined;

    user.password=newPassword;

    await user.save();
    return res
    .status(200)
    .json(
        new ApiResponse(200,"Password reset successfully",null)
    );
});

const changeCurrentPassword=asyncHandler(async(req,res)=>{
    const {oldPassword,newPassword}=req.body;
    const user=await User.findById(req.user?._id);
    const isPasswordValid=await user.isPasswordCorrect(oldPassword);
    if(!isPasswordValid){
        throw new ApiError(400,"Old password is incorrect");
    }
    user.password=newPassword;
    await user.save({validateBeforeSave:false});
    return res
    .status(200)
    .json(
        new ApiResponse(200,"Password changed successfully",null)
    );
}); 

export {registerUser,
    login,
    logoutUser,
    getCurrentUser,
    verifyEmail,
    resendVerificationEmail,
    refreshAccessToken,
    forgotPasswordRequest,
    resetForgotPassword,
    changeCurrentPassword
};