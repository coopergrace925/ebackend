import slugify from "slugify";
import { Request, Response, NextFunction } from "express";
import { catchAsyncError } from "../../utils/catchAsyncError.js";
import { AppError } from "../../utils/AppError.js";
import { prisma } from "./../../../Database/dbConnection.js";
import { ApiFeatures } from "../../utils/ApiFeatures.js";

const addBrand = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  req.body.slug = (slugify as any)(req.body.name);
  
  const addBrand = await prisma.brand.create({
    data: req.body
  });

  res.status(201).json({ message: "success", addBrand });
});

const getAllBrands = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  let apiFeature = new ApiFeatures(prisma.brand, req.query)
    .pagination()
    .fields()
    .filteration()
    .search()
    .sort();
  const PAGE_NUMBER = (apiFeature.queryString.page as unknown as number) * 1 || 1;
  const getAllBrands = await apiFeature.prismaQuery({
    where: { deletedAt: null }
  });

  res.status(201).json({ page: PAGE_NUMBER, message: "success", getAllBrands });
});

const updateBrand = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params as { id: string };
  req.body.slug = (slugify as any)(req.body.name);
  
  const updateBrand = await prisma.brand.update({
    where: { id, deletedAt: null },
    data: req.body
  }).catch(() => null);

  updateBrand && res.status(201).json({ message: "success", updateBrand });
  !updateBrand && next(new AppError("Brand was not found", 404));
});

const deleteBrand = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params as { id: string };
  
  const brand = await prisma.brand.update({
    where: { id, deletedAt: null },
    data: { deletedAt: new Date() }
  }).catch(() => null);

  brand && res.status(201).json({ message: "success", brand });
  !brand && next(new AppError("Brand was not found", 404));
});

export { addBrand, getAllBrands, updateBrand, deleteBrand };
