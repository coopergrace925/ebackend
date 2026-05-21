import { Request, Response, NextFunction } from "express";
import { prisma } from "../../../Database/dbConnection.js";
import { AppError } from "../../utils/AppError.js";
import { catchAsyncError } from "../../utils/catchAsyncError.js";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import { sendVerificationEmail } from "../../utils/emailService.js";
import { ErrorCodes } from "../../utils/errorCodes.js";

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: string;
    name: string;
  };
}

const signUp = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  const { name, email, password } = req.body;

  const isUserExist = await prisma.user.findUnique({ where: { email } });
  if (isUserExist) {
    return next(new AppError(ErrorCodes.USER_EXISTS.message, ErrorCodes.USER_EXISTS.code));
  }

  const user = await prisma.user.create({
    data: {
      name,
      email,
      password: bcrypt.hashSync(password, 8),
    },
  });

  const verificationToken = jwt.sign(
    { id: user.id, email: user.email },
    process.env.JWT_SECRET as string,
    { expiresIn: "24h" } as jwt.SignOptions
  );

  await sendVerificationEmail(user.email, verificationToken);

  const token = jwt.sign(
    { email: user.email, name: user.name, id: user.id, role: user.role },
    process.env.JWT_SECRET as string,
    { expiresIn: process.env.JWT_ACCESS_EXPIRATION || "15m" } as jwt.SignOptions
  );

  res.status(201).json({ message: "success", user, token, note: "Please verify your email" });
});

const signIn = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  const { email, password } = req.body;

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !bcrypt.compareSync(password, user.password)) {
    return next(new AppError(ErrorCodes.INVALID_CREDENTIALS.message, ErrorCodes.INVALID_CREDENTIALS.code));
  }

  const accessToken = jwt.sign(
    { email: user.email, name: user.name, id: user.id, role: user.role },
    process.env.JWT_SECRET as string,
    { expiresIn: process.env.JWT_ACCESS_EXPIRATION || "15m" } as jwt.SignOptions
  );

  const refreshToken = jwt.sign(
    { id: user.id },
    (process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET) as string,
    { expiresIn: process.env.JWT_REFRESH_EXPIRATION || "7d" } as jwt.SignOptions
  );

  res.status(200).json({ message: "success", accessToken, refreshToken });
});

const protectedRoutes = catchAsyncError(async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const token = req.headers.token as string | undefined;
  if (!token) return next(new AppError(ErrorCodes.TOKEN_MISSING.message, ErrorCodes.TOKEN_MISSING.code));

  const decoded = jwt.verify(token as string, process.env.JWT_SECRET as string) as jwt.JwtPayload;

  const user = await prisma.user.findUnique({ where: { id: decoded.id } });
  if (!user) return next(new AppError(ErrorCodes.NOT_FOUND.message, ErrorCodes.NOT_FOUND.code));

  if (user.passwordChangedAt) {
    const passwordChangedAt = Math.floor(user.passwordChangedAt.getTime() / 1000);
    if (passwordChangedAt > (decoded.iat as number))
      return next(new AppError(ErrorCodes.INVALID_TOKEN.message, ErrorCodes.INVALID_TOKEN.code));
  }

  req.user = {
    id: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
  };
  next();
});

const allowedTo = (...roles: string[]) => {
  return catchAsyncError(async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const upperRoles = roles.map((r) => r.toUpperCase());
    if (!req.user || !upperRoles.includes(req.user.role))
      return next(
        new AppError(
          `${ErrorCodes.UNAUTHORIZED.message}. Your are ${req.user?.role}`,
          ErrorCodes.UNAUTHORIZED.code
        )
      );
    next();
  });
};

const refreshAccessToken = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  const { refreshToken } = req.body;
  if (!refreshToken) return next(new AppError(ErrorCodes.TOKEN_MISSING.message, ErrorCodes.TOKEN_MISSING.code));

  const decoded = jwt.verify(
    refreshToken,
    (process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET) as string
  ) as jwt.JwtPayload;

  const user = await prisma.user.findUnique({ where: { id: decoded.id } });
  if (!user) return next(new AppError(ErrorCodes.INVALID_TOKEN.message, ErrorCodes.INVALID_TOKEN.code));

  const accessToken = jwt.sign(
    { email: user.email, name: user.name, id: user.id, role: user.role },
    process.env.JWT_SECRET as string,
    { expiresIn: process.env.JWT_ACCESS_EXPIRATION || "15m" } as jwt.SignOptions
  );

  res.status(200).json({ message: "success", accessToken });
});

const verifyEmail = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  const { token } = req.params;

  const decoded = jwt.verify(token as string, process.env.JWT_SECRET as string) as jwt.JwtPayload;
  const user = await prisma.user.findUnique({ where: { id: decoded.id } });

  if (!user) return next(new AppError(ErrorCodes.INVALID_TOKEN.message, ErrorCodes.INVALID_TOKEN.code));
  if (user.verified) return res.status(200).json({ message: "Email already verified" });

  await prisma.user.update({
    where: { id: user.id },
    data: { verified: true },
  });

  res.status(200).json({ message: "Email verified successfully" });
});

export { signUp, signIn, protectedRoutes, allowedTo, refreshAccessToken, verifyEmail };
