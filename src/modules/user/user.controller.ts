import { Request, Response, NextFunction } from "express";
import { catchAsyncError } from "../../utils/catchAsyncError.js";
import { AppError } from "../../utils/AppError.js";
import { ApiFeatures } from "../../utils/ApiFeatures.js";
import { prisma } from "../../../Database/dbConnection.js";
import bcrypt from "bcrypt";

interface AuthenticatedRequest extends Request {
  user?: { id: string; email: string; role: string; name: string };
}

const addUser = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  const hashedPassword = bcrypt.hashSync(req.body.password, 8);
  const addUser = await prisma.user.create({
    data: {
      ...req.body,
      password: hashedPassword,
      role: req.body.role?.toUpperCase() || 'USER'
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
  
  const updateData: Record<string, any> = { ...req.body };
  if (updateData.password) {
    updateData.password = bcrypt.hashSync(updateData.password, 8);
  }
  if (updateData.role) {
    updateData.role = updateData.role.toUpperCase();
  }

  const updateUser = await prisma.user.update({
    where: { id, deletedAt: null },
    data: updateData
  }).catch(() => null);

  updateUser && res.status(201).json({ message: "success", updateUser });
  !updateUser && next(new AppError("User was not found", 404));
});

const changeUserPassword = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params as { id: string };
  
  const changeUserPassword = await prisma.user.update({
    where: { id, deletedAt: null },
    data: {
      password: bcrypt.hashSync(req.body.password, 8),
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
