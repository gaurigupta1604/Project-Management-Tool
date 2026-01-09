import mongoose,{Schema} from "mongoose";
import bcrypt from "bcryptjs"; 
import jwt from "jsonwebtoken";
import crypto from "crypto";
const userSchema = new Schema(

    {
        username: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
            index: true
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },
        fullName: {
            type: String,
            required: false,
            trim: true
        },
        avatar: {
            type: {
                url: String, // cloudinary url
                localPath: String
            },
            default: {
                url: "https://placehold.co/200x200/png",
                localPath: ""
            }
        },

        password : {
            type : String,
            required : [true, "Password is required"]
        },
        isEmailVerified : {
            type : Boolean,
            default : false
        },
        refreshToken : {
            type : String,
            default : null
        },
        forgotPasswordToken : {
            type : String,
        },
        forgotPasswordTokenExpiry : {
            type : Date,
        },
        emailVerificationToken : {
            type : String,
        },
        emailVerificationTokenExpiry : {
            type : Date,
        },    
    },
    { timestamps: true }
);



userSchema.pre("save", async function (next) {
    //if password is not modified, move to next middleware
    if (!this.isModified("password")) return;
    this.password=await bcrypt.hash(this.password, 10);
});

userSchema.methods.isPasswordValid = async function (password) {
    return await bcrypt.compare(password, this.password);
};    
userSchema.methods.generateAccessToken = function () {
    return jwt.sign(
        { _id: this._id,
            username: this.username,
            email: this.email
        },
        process.env.ACCESS_TOKEN_SECRET,
        { expiresIn: process.env.ACCESS_TOKEN_EXPIRY }
    );
};
userSchema.methods.generateRefreshToken = function () {
    return jwt.sign(
        { _id: this._id,
        },
        process.env.REFRESH_TOKEN_SECRET,
        { expiresIn: process.env.REFRESH_TOKEN_EXPIRY }
    );
};
//generate long string using crypto modules
userSchema.methods.generateTemporaryToken = function (type) {
    const unHashedToken=crypto.randomBytes(20).toString("hex");

    const hashedToken=crypto.createHash("sha256")
    .update(unHashedToken)
    .digest("hex");
    const tokenExpiry=Date.now() + 20*60*1000; //20 minutes
    return {
        unHashedToken,
        hashedToken,
        tokenExpiry};
};    

export const User =mongoose.model("User", userSchema);