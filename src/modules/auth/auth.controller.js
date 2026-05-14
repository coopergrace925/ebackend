import { userModel } from "../../../Database/models/user.model.js";
import { AppError } from "../../utils/AppError.js";
import { catchAsyncError } from "../../utils/catchAsyncError.js";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import { sendVerificationEmail } from "../../utils/emailService.js";
import { ErrorCodes } from "../../utils/errorCodes.js";

const signUp = catchAsyncError(async (req, res, next) => {
  let isUserExist = await userModel.findOne({ email: req.body.email });
  if (isUserExist) {
    return next(new AppError(ErrorCodes.USER_EXISTS.message, ErrorCodes.USER_EXISTS.code));
  }
  const user = new userModel(req.body);
  await user.save();

  const verificationToken = jwt.sign(
    { id: user._id, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: '24h' }
  );

  await sendVerificationEmail(user.email, verificationToken);

  let token = jwt.sign(
    { email: user.email, name: user.name, id: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_ACCESS_EXPIRATION || '15m' }
  );
  res.status(201).json({ message: "success", user, token, note: "Please verify your email" });
});

const signIn = catchAsyncError(async (req, res, next) => {
  const { email, password } = req.body;
  let user = await userModel.findOne({ email });
  if (!user || !bcrypt.compareSync(password, user.password)) {
    return next(new AppError(ErrorCodes.INVALID_CREDENTIALS.message, ErrorCodes.INVALID_CREDENTIALS.code));
  }
  
  const accessToken = jwt.sign(
    { email: user.email, name: user.name, id: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_ACCESS_EXPIRATION || '15m' }
  );
  
  const refreshToken = jwt.sign(
    { id: user._id },
    process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRATION || '7d' }
  );
  
  res.status(200).json({ message: "success", accessToken, refreshToken });
});

const protectedRoutes = catchAsyncError(async (req, res, next) => {
  const { token } = req.headers;
  if (!token) return next(new AppError(ErrorCodes.TOKEN_MISSING.message, ErrorCodes.TOKEN_MISSING.code));

  let decoded = await jwt.verify(token, process.env.JWT_SECRET);

  let user = await userModel.findById(decoded.id);
  if (!user) return next(new AppError(ErrorCodes.NOT_FOUND.message, ErrorCodes.NOT_FOUND.code));

  if (user.passwordChangedAt) {
    let passwordChangedAt = parseInt(user.passwordChangedAt.getTime() / 1000);
    if (passwordChangedAt > decoded.iat)
      return next(new AppError(ErrorCodes.INVALID_TOKEN.message, ErrorCodes.INVALID_TOKEN.code));
  }

  req.user = user;
  next();
});

const allowedTo = (...roles) => {
  return catchAsyncError(async (req, res, next) => {
    if (!roles.includes(req.user.role))
      return next(
        new AppError(
          `${ErrorCodes.UNAUTHORIZED.message}. Your are ${req.user.role}`,
          ErrorCodes.UNAUTHORIZED.code
        )
      );
    next();
  });
};

const refreshAccessToken = catchAsyncError(async (req, res, next) => {
  const { refreshToken } = req.body;
  if (!refreshToken) return next(new AppError(ErrorCodes.TOKEN_MISSING.message, ErrorCodes.TOKEN_MISSING.code));

  const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET);
  const user = await userModel.findById(decoded.id);
  
  if (!user) return next(new AppError(ErrorCodes.INVALID_TOKEN.message, ErrorCodes.INVALID_TOKEN.code));

  const accessToken = jwt.sign(
    { email: user.email, name: user.name, id: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_ACCESS_EXPIRATION || '15m' }
  );

  res.status(200).json({ message: "success", accessToken });
});

const verifyEmail = catchAsyncError(async (req, res, next) => {
  const { token } = req.params;
  
  const decoded = jwt.verify(token, process.env.JWT_SECRET);
  const user = await userModel.findById(decoded.id);
  
  if (!user) return next(new AppError(ErrorCodes.INVALID_TOKEN.message, ErrorCodes.INVALID_TOKEN.code));
  if (user.verified) return res.status(200).json({ message: "Email already verified" });
  
  user.verified = true;
  await user.save();
  
  res.status(200).json({ message: "Email verified successfully" });
});

export { signUp, signIn, protectedRoutes, allowedTo, refreshAccessToken, verifyEmail };
