import { catchAsyncError } from "../../utils/catchAsyncError.js";
import { AppError } from "../../utils/AppError.js";
import { ApiFeatures } from "../../utils/ApiFeatures.js";
import { prisma } from "./../../../Database/dbConnection.js";

const addReview = catchAsyncError(async (req, res, next) => {
  req.body.userId = req.user.id;
  
  const isReviewed = await prisma.review.findFirst({
    where: {
      userId: req.user.id,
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

const getAllReviews = catchAsyncError(async (req, res, next) => {
  let apiFeature = new ApiFeatures(prisma.review, req.query)
    .pagination()
    .fields()
    .filteration()
    .search()
    .sort();
  const PAGE_NUMBER = apiFeature.queryString.page * 1 || 1;
  const getAllReviews = await apiFeature.prismaQuery({
    where: { deletedAt: null }
  });
  
  res.status(201).json({ page: PAGE_NUMBER, message: "success", getAllReviews });
});

const getSpecificReview = catchAsyncError(async (req, res, next) => {
  const { id } = req.params;
  
  const result = await prisma.review.findUnique({
    where: { id, deletedAt: null }
  });

  !result && next(new AppError("Review was not found", 404));
  result && res.status(200).json({ message: "success", result });
});

const updateReview = catchAsyncError(async (req, res, next) => {
  const { id } = req.params;
  
  const updateReview = await prisma.review.update({
    where: { id, userId: req.user.id, deletedAt: null },
    data: req.body
  }).catch(() => null);

  updateReview && res.status(201).json({ message: "success", updateReview });
  !updateReview && next(new AppError("Review was not found or you're not authorized to review this project", 404));
});

const deleteReview = catchAsyncError(async (req, res, next) => {
  const { id } = req.params;
  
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
