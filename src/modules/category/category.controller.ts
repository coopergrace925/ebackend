import slugify from "slugify";
import { Request, Response, NextFunction } from "express";
import { prisma } from "./../../../Database/dbConnection.js";
import { catchAsyncError } from "../../utils/catchAsyncError.js";
import { AppError } from "../../utils/AppError.js";
import { ApiFeatures } from "../../utils/ApiFeatures.js";

interface MulterRequest extends Request {
  file: Express.Multer.File | undefined;
}

const addCategory = catchAsyncError(async (req: MulterRequest, res: Response, next: NextFunction) => {
  req.body.image = req.file!.filename;
  req.body.slug = (slugify as any)(req.body.name);
  
  const addcategory = await prisma.category.create({
    data: req.body
  });

  res.status(201).json({ message: "success", addcategory });
});

const getAllCategories = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  let apiFeature = new ApiFeatures(prisma.category, req.query)
    .pagination()
    .fields()
    .filteration()
    .search()
    .sort();
  const PAGE_NUMBER = (apiFeature.queryString.page as unknown as number) * 1 || 1;
  const getAllCategories = await apiFeature.prismaQuery({
    where: { deletedAt: null }
  });

  res.status(201).json({ page: PAGE_NUMBER, message: "success", getAllCategories });
});

const updateCategory = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params as { id: string };
  if (req.body.name) {
    req.body.slug = (slugify as any)(req.body.name);
  }
  
  const updateCategory = await prisma.category.update({
    where: { id, deletedAt: null },
    data: req.body
  }).catch(() => null);

  updateCategory && res.status(201).json({ message: "success", updateCategory });
  !updateCategory && next(new AppError("category was not found", 404));
});

const deleteCategory = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params as { id: string };
  
  const category = await prisma.category.update({
    where: { id, deletedAt: null },
    data: { deletedAt: new Date() }
  }).catch(() => null);

  category && res.status(201).json({ message: "success", category });
  !category && next(new AppError("category was not found", 404));
});

export { addCategory, getAllCategories, updateCategory, deleteCategory };
