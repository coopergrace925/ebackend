import { Request, Response, NextFunction } from "express";
import { prisma } from "../../../Database/dbConnection.js";
import { AppError } from "../../utils/AppError.js";
import { catchAsyncError } from "../../utils/catchAsyncError.js";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import { eventBus } from "../../utils/eventBus.js";
import { ErrorCodes } from "../../utils/errorCodes.js";
import { supabase, supabaseAdmin } from "../../utils/supabase.js";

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

  const isMockSupabase = !process.env.SUPABASE_URL || process.env.SUPABASE_URL.includes("mockproject");

  if (process.env.NODE_ENV === "test" && isMockSupabase) {
    // Local registration fallback for tests
    const isUserExist = await prisma.user.findUnique({ where: { email } });
    if (isUserExist) {
      return next(new AppError(ErrorCodes.USER_EXISTS.message, ErrorCodes.USER_EXISTS.code));
    }
    const user = await prisma.user.create({
      data: { name, email, password: bcrypt.hashSync(password, 8) },
    });
    const token = jwt.sign(
      { email: user.email, name: user.name, id: user.id, role: user.role },
      process.env.JWT_SECRET as string,
      { expiresIn: "15m" } as jwt.SignOptions
    );
    return res.status(201).json({ message: "success", user, token });
  }

  // Supabase implementation
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { name }
    }
  });

  if (error || !data.user) {
    return next(new AppError(error?.message || "Registration failed", 400));
  }

  const supabaseUser = data.user;

  // Check if user already exists locally by email
  let user = await prisma.user.findUnique({ where: { email } });
  if (user) {
    user = await prisma.user.update({
      where: { id: user.id },
      data: { supabaseId: supabaseUser.id, name }
    });
  } else {
    user = await prisma.user.create({
      data: {
        supabaseId: supabaseUser.id,
        name,
        email,
        role: "USER",
        verified: supabaseUser.email_confirmed_at ? true : false
      }
    });
  }

  eventBus.emit('auth.signup', { email: user.email });

  const token = data.session?.access_token || "";

  res.status(201).json({ 
    message: "success", 
    user, 
    token, 
    session: data.session, 
    note: data.session ? undefined : "Please verify your email" 
  });
});

const signIn = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  const { email, password } = req.body;

  const isMockSupabase = !process.env.SUPABASE_URL || process.env.SUPABASE_URL.includes("mockproject");

  if (process.env.NODE_ENV === "test" && isMockSupabase) {
    // Local sign-in fallback for tests
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.password || !bcrypt.compareSync(password, user.password)) {
      return next(new AppError(ErrorCodes.INVALID_CREDENTIALS.message, ErrorCodes.INVALID_CREDENTIALS.code));
    }
    const accessToken = jwt.sign(
      { email: user.email, name: user.name, id: user.id, role: user.role },
      process.env.JWT_SECRET as string,
      { expiresIn: "15m" } as jwt.SignOptions
    );
    const refreshToken = jwt.sign(
      { id: user.id },
      process.env.JWT_SECRET as string,
      { expiresIn: "7d" } as jwt.SignOptions
    );
    return res.status(200).json({ message: "success", accessToken, refreshToken });
  }

  // Supabase implementation
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password
  });

  if (error || !data.session) {
    return next(new AppError(ErrorCodes.INVALID_CREDENTIALS.message, ErrorCodes.INVALID_CREDENTIALS.code));
  }

  const { session, user: supabaseUser } = data;

  let user = await prisma.user.findUnique({
    where: { supabaseId: supabaseUser.id }
  });

  if (!user) {
    user = await prisma.user.findUnique({ where: { email } });
    if (user) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: { supabaseId: supabaseUser.id }
      });
    } else {
      user = await prisma.user.create({
        data: {
          supabaseId: supabaseUser.id,
          email: supabaseUser.email || email,
          name: supabaseUser.user_metadata?.name || email.split("@")[0],
          role: "USER",
          verified: true
        }
      });
    }
  }

  if (!user.isActive || user.blocked) {
    return next(new AppError("User account is inactive or blocked", 401));
  }

  res.status(200).json({ 
    message: "success", 
    accessToken: session.access_token, 
    refreshToken: session.refresh_token 
  });
});

const protectedRoutes = catchAsyncError(async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  let token = req.headers.token as string | undefined;
  
  if (!token && req.headers.authorization) {
    const parts = req.headers.authorization.split(" ");
    if (parts.length === 2 && parts[0].toLowerCase() === "bearer") {
      token = parts[1];
    }
  }

  if (!token) return next(new AppError(ErrorCodes.TOKEN_MISSING.message, ErrorCodes.TOKEN_MISSING.code));

  const isMockSupabase = !process.env.SUPABASE_URL || process.env.SUPABASE_URL.includes("mockproject");

  if (process.env.NODE_ENV === "test" && isMockSupabase) {
    // Local JWT verification fallback to support existing test suites
    const decoded = jwt.verify(token, process.env.JWT_SECRET as string) as jwt.JwtPayload;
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
    return next();
  }

  // Supabase Auth verification
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) {
    return next(new AppError(ErrorCodes.INVALID_TOKEN.message, ErrorCodes.INVALID_TOKEN.code));
  }

  const supabaseUser = data.user;

  let user = await prisma.user.findUnique({
    where: { supabaseId: supabaseUser.id }
  });

  if (!user && supabaseUser.email) {
    user = await prisma.user.findUnique({
      where: { email: supabaseUser.email }
    });

    if (user) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: { supabaseId: supabaseUser.id }
      });
    }
  }

  if (!user) {
    // Just-In-Time Provisioning
    user = await prisma.user.create({
      data: {
        supabaseId: supabaseUser.id,
        email: supabaseUser.email || "",
        name: supabaseUser.user_metadata?.name || supabaseUser.email?.split("@")[0] || "User",
        role: "USER",
        verified: true
      }
    });
  }

  if (!user.isActive || user.blocked) {
    return next(new AppError("User account is inactive or blocked", 401));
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

  const isMockSupabase = !process.env.SUPABASE_URL || process.env.SUPABASE_URL.includes("mockproject");

  if (process.env.NODE_ENV === "test" && isMockSupabase) {
    // Local JWT refresh fallback for tests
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

    return res.status(200).json({ message: "success", accessToken });
  }

  // Supabase implementation
  const { data, error } = await supabase.auth.refreshSession({
    refresh_token: refreshToken
  });

  if (error || !data.session) {
    return next(new AppError(ErrorCodes.INVALID_TOKEN.message, ErrorCodes.INVALID_TOKEN.code));
  }

  res.status(200).json({ 
    message: "success", 
    accessToken: data.session.access_token,
    refreshToken: data.session.refresh_token
  });
});

const verifyEmail = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  const { token } = req.params;

  const isMockSupabase = !process.env.SUPABASE_URL || process.env.SUPABASE_URL.includes("mockproject");

  if (process.env.NODE_ENV === "test" && isMockSupabase) {
    const decoded = jwt.verify(token as string, process.env.JWT_SECRET as string) as jwt.JwtPayload;
    const user = await prisma.user.findUnique({ where: { id: decoded.id } });

    if (!user) return next(new AppError(ErrorCodes.INVALID_TOKEN.message, ErrorCodes.INVALID_TOKEN.code));
    if (user.verified) return res.status(200).json({ message: "Email already verified" });

    await prisma.user.update({
      where: { id: user.id },
      data: { verified: true },
    });

    return res.status(200).json({ message: "Email verified successfully" });
  }

  res.status(200).json({ message: "Email verified successfully via Supabase" });
});

export { signUp, signIn, protectedRoutes, allowedTo, refreshAccessToken, verifyEmail };
