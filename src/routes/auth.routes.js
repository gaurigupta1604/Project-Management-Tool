import {Router} from "express";
import {registerUser,login,logoutUser,verifyEmail, refreshAccessToken, forgotPasswordRequest,
    resetForgotPassword,getCurrentUser,changeCurrentPassword,resendVerificationEmail} from "../controller/auth.controller.js";
import {validate} from "../middlewares/validator.middleware.js";   
import {userRegistrationValidator,userLoginValidator,userForgotPasswordValidator,userResetForgotPasswordValidator,
     userChangeCurrentPasswordValidator,} from "../validators/index.js";
import {verifyJWT} from "../middlewares/auth.middleware.js";
const router = Router();

//unsecured routes- doesnt require authentication
router.route("/register").post(userRegistrationValidator(),validate,registerUser);
router.route("/login").post(userLoginValidator(),validate,login);
router.route("/verify-email/:verificationToken").get(verifyEmail); // to be implemented
router.route("/refresh-token").post(refreshAccessToken); // to be implemented
router.route("/forgot-password").post(userForgotPasswordValidator(),validate,forgotPasswordRequest);
router.route("/reset-password/:resetToken").post(userResetForgotPasswordValidator(),validate,
resetForgotPassword);
//secured routes
router.route("/logout").post(verifyJWT,logoutUser);
router.route("/current-user").get(verifyJWT,getCurrentUser);
router.route("/change-password").post(verifyJWT,userChangeCurrentPasswordValidator,
    changeCurrentPassword);
router.route("/resend-verification-email").post(verifyJWT,resendVerificationEmail);       

export default router;