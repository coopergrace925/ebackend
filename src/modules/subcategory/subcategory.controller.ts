import { Request, Response, NextFunction } from "express";
import slugify from "slugify";
import { catchAsyncError } from "../../utils/catchAsyncError.js";
import { AppError } from "../../utils/AppError.js";
import { prisma } from "./../../../Database/dbConnection.js";
import { ApiFeatures } from "../../utils/ApiFeatures.js";

interface AuthenticatedRequest extends Request {
  user?: { id: string; email: string; role: string; name: string };
}

const addSubCategory = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  req.body.slug = (slugify as any)(req.body.name);
  
  const addSubcategory = await prisma.subcategory.create({
    data: req.body
  });

  res.status(201).json({ message: "success", addSubcategory });
});

const getAllSubCategories = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  let filterObj: Record<string, any> = { deletedAt: null };

  if (req.params.category) {
    filterObj.categoryId = req.params.category;
  }

  const apiFeature = new ApiFeatures(prisma.subcategory, req.query)
    .filteration();

  const getAllSubCategories = await apiFeature.prismaQuery({
    where: filterObj
  });

  res.status(201).json({ message: "success", getAllSubCategories });
});

const updateSubCategory = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params as { id: string };
  if (req.body.name) {
    req.body.slug = (slugify as any)(req.body.name);
  }
  
  const updateSubCategory = await prisma.subcategory.update({
    where: { id, deletedAt: null },
    data: req.body
  }).catch(() => null);

  updateSubCategory && res.status(201).json({ message: "success", updateSubCategory });
  !updateSubCategory && next(new AppError("subcategory was not found", 404));
});

const deleteSubCategory = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params as { id: string };
  
  const subcategory = await prisma.subcategory.update({
    where: { id, deletedAt: null },
    data: { deletedAt: new Date() }
  }).catch(() => null);

  subcategory && res.status(201).json({ message: "success", subcategory });
  !subcategory && next(new AppError("subcategory was not found", 404));
});

export {
  addSubCategory,
  getAllSubCategories,
  updateSubCategory,
  deleteSubCategory,
};
