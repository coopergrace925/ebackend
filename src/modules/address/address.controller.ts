import { Response, NextFunction } from "express";
import { prisma } from "../../../Database/dbConnection.js";
import { AppError } from "../../utils/AppError.js";
import { catchAsyncError } from "../../utils/catchAsyncError.js";
import { AuthenticatedRequest } from "../auth/auth.controller.js";

const addAddress = catchAsyncError(async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const address = await prisma.address.create({
    data: {
      ...req.body,
      userId: req.user!.id,
    },
  });

  res.status(201).json({ message: "success", addAddress: address });
});

const removeAddress = catchAsyncError(async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const address = await prisma.address.delete({
    where: {
      id: req.body.address,
      userId: req.user!.id,
    },
  });

  if (!address) {
    return next(new AppError("Address was not found", 404));
  }

  res.status(200).json({ message: "success", removeAddress: address });
});

const getAllAddresses = catchAsyncError(async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const addresses = await prisma.address.findMany({
    where: { userId: req.user!.id },
  });

  res.status(200).json({ message: "success", getAllAddresses: addresses });
});

export { addAddress, removeAddress, getAllAddresses };
