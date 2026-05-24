import { Request, Response, NextFunction } from "express";
import { catchAsyncError } from "../../utils/catchAsyncError.js";
import { AppError } from "../../utils/AppError.js";
import { ApiFeatures } from "../../utils/ApiFeatures.js";
import { prisma } from "../../../Database/dbConnection.js";
import bcrypt from "bcrypt";
import { supabase, supabaseAdmin } from "../../utils/supabase.js";

interface AuthenticatedRequest extends Request {
  user?: { id: string; email: string; role: string; name: string };
}

const addUser = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  const isMockSupabase = !process.env.SUPABASE_URL || process.env.SUPABASE_URL.includes("mockproject");

  if (process.env.NODE_ENV === "test" && isMockSupabase) {
    const hashedPassword = bcrypt.hashSync(req.body.password, 8);
    const addUser = await prisma.user.create({
      data: {
        ...req.body,
        password: hashedPassword,
        role: req.body.role?.toUpperCase() || 'USER'
      }
    });
    return res.status(201).json({ message: "success", addUser });
  }

  // Supabase implementation
  const { password, role, ...userData } = req.body;
  const { data: supabaseData, error: supabaseError } = await supabaseAdmin.auth.admin.createUser({
    email: req.body.email,
    password: password,
    email_confirm: true,
    user_metadata: { name: req.body.name }
  });

  if (supabaseError || !supabaseData.user) {
    return next(new AppError(supabaseError?.message || "Failed to create Supabase user", 400));
  }

  const addUser = await prisma.user.create({
    data: {
      ...userData,
      supabaseId: supabaseData.user.id,
      role: role?.toUpperCase() || 'USER',
      verified: true
    }
  });

  res.status(201).json({ message: "success", addUser });
});

const getAllUsers = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  let apiFeature = new ApiFeatures(prisma.user, req.query)
    .pagination()
    .fields()
    .filteration()
    .search()
    .sort();
  
  const PAGE_NUMBER = (apiFeature as any).queryString.page * 1 || 1;
  const getAllUsers = await apiFeature.prismaQuery({
    where: { deletedAt: null }
  });

  res.status(201).json({ page: PAGE_NUMBER, message: "success", getAllUsers });
});

const updateUser = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params as { id: string };
  
  const user = await prisma.user.findFirst({
    where: { id, deletedAt: null }
  });

  if (!user) {
    return next(new AppError("User was not found", 404));
  }

  const updateData: Record<string, any> = { ...req.body };
  const isMockSupabase = !process.env.SUPABASE_URL || process.env.SUPABASE_URL.includes("mockproject");

  if (updateData.password) {
    if (user.supabaseId && !isMockSupabase) {
      const { error } = await supabaseAdmin.auth.admin.updateUserById(user.supabaseId, {
        password: updateData.password
      });
      if (error) {
        return next(new AppError(error.message, 400));
      }
    }
    updateData.password = bcrypt.hashSync(updateData.password, 8);
  }
  if (updateData.role) {
    updateData.role = updateData.role.toUpperCase();
  }

  const updatedUser = await prisma.user.update({
    where: { id, deletedAt: null },
    data: updateData
  }).catch(() => null);

  updatedUser && res.status(201).json({ message: "success", updateUser: updatedUser });
  !updatedUser && next(new AppError("User was not found", 404));
});

const changeUserPassword = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params as { id: string };
  const { password } = req.body;

  const user = await prisma.user.findFirst({
    where: { id, deletedAt: null }
  });

  if (!user) {
    return next(new AppError("User was not found", 404));
  }

  const isMockSupabase = !process.env.SUPABASE_URL || process.env.SUPABASE_URL.includes("mockproject");

  if (user.supabaseId && !isMockSupabase) {
    const { error } = await supabaseAdmin.auth.admin.updateUserById(user.supabaseId, {
      password
    });
    if (error) {
      return next(new AppError(error.message, 400));
    }
  }

  const changeUserPassword = await prisma.user.update({
    where: { id, deletedAt: null },
    data: {
      password: bcrypt.hashSync(password, 8),
      passwordChangedAt: new Date()
    }
  }).catch(() => null);

  changeUserPassword &&
    res.status(201).json({ message: "success", changeUserPassword });
  !changeUserPassword && next(new AppError("User was not found", 404));
});

const deleteUser = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params as { id: string };
  
  const user = await prisma.user.update({
    where: { id, deletedAt: null },
    data: { deletedAt: new Date() }
  }).catch(() => null);

  user && res.status(201).json({ message: "success", user });
  !user && next(new AppError("User was not found", 404));
});

export { addUser, getAllUsers, updateUser, deleteUser, changeUserPassword };
