import express from "express"
import cors from "cors";
import cookieParser from "cookie-parser";

const app = express();
//basic configurations and middlewares
app.use(express.json({limit:"16kb"})); //middleware to parse JSON bodies
app.use(express.urlencoded({ extended: true ,limit:"16kb"})); //middleware to parse URL-encoded bodies
app.use(express.static('public')); //serve static files from 'public' directory
app.use(cookieParser());

//cors configuration
app.use(cors({
  origin: process.env.CORS_ORIGIN?.split(",")||"http://localhost:5173", //allow all origins - adjust as needed for security
  credentials: true, //allow cookies and credentials
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"], //allowed methods
  allowedHeaders: ["Content-Type", "Authorization"], //allowed headers
}));

//importing routes
import healthcheckRouter from "./routes/healthcheck.routes.js";
app.use("/api/v1/healthcheck", healthcheckRouter);
import authRouter from "./routes/auth.routes.js";
app.use("/api/v1/auth", authRouter);

//sample route
app.get('/', (req, res) => { //create routes
  res.send('Hello World!')
});

export default app;