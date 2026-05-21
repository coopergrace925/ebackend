import { Response, NextFunction } from "express";
import { prisma } from "../../../Database/dbConnection.js";
import { AppError } from "../../utils/AppError.js";
import { catchAsyncError } from "../../utils/catchAsyncError.js";
import { AuthenticatedRequest } from "../auth/auth.controller.js";

const addToWishList = catchAsyncError(async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const { productId } = req.body;

  const user = await prisma.user.update({
    where: { id: req.user!.id },
    data: {
      wishlist: {
        connect: { id: productId },
      },
    },
    include: { wishlist: true },
  });

  res.status(201).json({ message: "success", addToWishList: user.wishlist });
});

const removeFromWishList = catchAsyncError(async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const { productId } = req.body;

  const user = await prisma.user.update({
    where: { id: req.user!.id },
    data: {
      wishlist: {
        disconnect: { id: productId },
      },
    },
    include: { wishlist: true },
  });

  res.status(200).json({ message: "success", removeFromWishList: user.wishlist });
});

const getAllUserWishList = catchAsyncError(async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    include: { wishlist: true },
  });

  if (!user) {
    return next(new AppError("WishList was not found", 404));
  }

  res.status(200).json({ message: "success", getAllUserWishList: user.wishlist });
});

export { addToWishList, removeFromWishList, getAllUserWishList };
