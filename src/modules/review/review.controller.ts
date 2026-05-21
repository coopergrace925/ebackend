import { Request, Response, NextFunction } from "express";
import { catchAsyncError } from "../../utils/catchAsyncError.js";
import { AppError } from "../../utils/AppError.js";
import { ApiFeatures } from "../../utils/ApiFeatures.js";
import { prisma } from "./../../../Database/dbConnection.js";

interface AuthenticatedRequest extends Request {
  user?: { id: string; email: string; role: string; name: string };
}

const addReview = catchAsyncError(async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  req.body.userId = req.user!.id;
  
  const isReviewed = await prisma.review.findFirst({
    where: {
      userId: req.user!.id,
      productId: req.body.productId,
      deletedAt: null
    }
  });
  
  if (isReviewed) return next(new AppError("You created a review before", 409));
  
  const addReview = await prisma.review.create({
    data: req.body
  });

  res.status(201).json({ message: "success", addReview });
});

const getAllReviews = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  let apiFeature = new ApiFeatures(prisma.review, req.query)
    .pagination()
    .fields()
    .filteration()
    .search()
    .sort();
  const PAGE_NUMBER = (apiFeature as any).queryString.page * 1 || 1;
  const getAllReviews = await apiFeature.prismaQuery({
    where: { deletedAt: null }
  });
  
  res.status(201).json({ page: PAGE_NUMBER, message: "success", getAllReviews });
});

const getSpecificReview = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params as { id: string };
  
  const result = await prisma.review.findUnique({
    where: { id, deletedAt: null }
  });

  !result && next(new AppError("Review was not found", 404));
  result && res.status(200).json({ message: "success", result });
});

const updateReview = catchAsyncError(async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const { id } = req.params as { id: string };
  
  const updateReview = await prisma.review.update({
    where: { id, userId: req.user!.id, deletedAt: null },
    data: req.body
  }).catch(() => null);

  updateReview && res.status(201).json({ message: "success", updateReview });
  !updateReview && next(new AppError("Review was not found or you're not authorized to review this project", 404));
});

const deleteReview = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params as { id: string };
  
  const Review = await prisma.review.update({
    where: { id, deletedAt: null },
    data: { deletedAt: new Date() }
  }).catch(() => null);

  Review && res.status(201).json({ message: "success", Review });
  !Review && next(new AppError("Review was not found", 404));
});

export {
  addReview,
  getAllReviews,
  getSpecificReview,
  updateReview,
  deleteReview,
};
