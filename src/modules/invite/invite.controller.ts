import { Request, Response, NextFunction } from "express";
import crypto from "crypto";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { prisma } from "../../../Database/dbConnection.js";
import { AppError } from "../../utils/AppError.js";
import { catchAsyncError } from "../../utils/catchAsyncError.js";
import { eventBus } from "../../utils/eventBus.js";
import { ErrorCodes } from "../../utils/errorCodes.js";
import { supabase, supabaseAdmin } from "../../utils/supabase.js";

// Create an invitation (Admin only)
const createInvite = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  const { email, role = "ADMIN" } = req.body;

  // Check if user already exists
  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    return next(new AppError(ErrorCodes.USER_EXISTS.message, ErrorCodes.USER_EXISTS.code));
  }

  // Generate secure token and expiry (24 hours)
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  // Check if an active invite exists for this email
  const existingInvite = await prisma.invite.findUnique({ where: { email } });
  
  let invite;
  if (existingInvite) {
    // If it exists, update token and expiry
    invite = await prisma.invite.update({
      where: { id: existingInvite.id },
      data: {
        token,
        expiresAt,
        role: role.toUpperCase() as any,
        accepted: false
      }
    });
  } else {
    // Create new invite
    invite = await prisma.invite.create({
      data: {
        email,
        role: role.toUpperCase() as any,
        token,
        expiresAt
      }
    });
  }

  // Emit event to trigger sending email asynchronously
  eventBus.emit("invite.created", { email, token });

  res.status(201).json({
    message: "success",
    data: {
      id: invite.id,
      email: invite.email,
      role: invite.role,
      expiresAt: invite.expiresAt,
      accepted: invite.accepted
    }
  });
});

// Accept invitation (Public)
const acceptInvite = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  const { token, name, password } = req.body;

  // Find valid invite
  const invite = await prisma.invite.findUnique({ where: { token } });
  if (!invite || invite.accepted || invite.expiresAt < new Date()) {
    return next(new AppError("Invalid or expired invitation token", 400));
  }

  // Check if user already exists (safety check)
  const existingUser = await prisma.user.findUnique({ where: { email: invite.email } });
  if (existingUser) {
    return next(new AppError(ErrorCodes.USER_EXISTS.message, ErrorCodes.USER_EXISTS.code));
  }

  const isMockSupabase = !process.env.SUPABASE_URL || process.env.SUPABASE_URL.includes("mockproject");

  if (process.env.NODE_ENV === "test" && isMockSupabase) {
    // Local creation fallback for unit tests
    const user = await prisma.user.create({
      data: {
        name,
        email: invite.email,
        password: bcrypt.hashSync(password, 8),
        role: invite.role,
        verified: true
      }
    });

    await prisma.invite.update({
      where: { id: invite.id },
      data: {
        accepted: true,
        token: `accepted-${invite.id}`
      }
    });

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

    return res.status(200).json({
      message: "success",
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  }

  // Create user in Supabase via Admin client (email is auto-confirmed since this is admin invitation)
  const { data: supabaseData, error: supabaseError } = await supabaseAdmin.auth.admin.createUser({
    email: invite.email,
    password: password,
    email_confirm: true,
    user_metadata: { name }
  });

  if (supabaseError || !supabaseData.user) {
    return next(new AppError(supabaseError?.message || "Failed to create Supabase user", 400));
  }

  const supabaseUser = supabaseData.user;

  // Create user record locally
  const user = await prisma.user.create({
    data: {
      supabaseId: supabaseUser.id,
      name,
      email: invite.email,
      role: invite.role,
      verified: true
    }
  });

  // Mark invitation as accepted
  await prisma.invite.update({
    where: { id: invite.id },
    data: {
      accepted: true,
      token: `accepted-${invite.id}`
    }
  });

  // Authenticate user immediately to get session tokens
  const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
    email: invite.email,
    password
  });

  if (authError || !authData.session) {
    return next(new AppError(authError?.message || "Failed to sign in accepted user", 400));
  }

  res.status(200).json({
    message: "success",
    accessToken: authData.session.access_token,
    refreshToken: authData.session.refresh_token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    }
  });
});

// List all invitations (Admin only)
const listInvites = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  const invites = await prisma.invite.findMany({
    orderBy: { createdAt: "desc" }
  });

  res.status(200).json({
    message: "success",
    data: invites
  });
});

// Revoke/Delete invitation (Admin only)
const revokeInvite = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  const id = req.params.id as string;

  const invite = await prisma.invite.findUnique({ where: { id } });
  if (!invite) {
    return next(new AppError(ErrorCodes.NOT_FOUND.message, ErrorCodes.NOT_FOUND.code));
  }

  await prisma.invite.delete({ where: { id } });

  res.status(200).json({ message: "success" });
});

export { createInvite, acceptInvite, listInvites, revokeInvite };
