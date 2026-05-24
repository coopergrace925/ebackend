import { Request, Response, NextFunction } from "express";
import { prisma } from "../../../Database/dbConnection.js";
import { AppError } from "../../utils/AppError.js";
import { catchAsyncError } from "../../utils/catchAsyncError.js";

// Create a new Region
const createRegion = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  const { name, currencyCode, taxRate = 0 } = req.body;

  // Check if name is unique
  const existingRegion = await prisma.region.findUnique({ where: { name } });
  if (existingRegion) {
    return next(new AppError(`Region with name "${name}" already exists`, 409));
  }

  const region = await prisma.region.create({
    data: {
      name,
      currencyCode: currencyCode.toUpperCase(),
      taxRate: parseFloat(taxRate),
    },
  });

  res.status(201).json({ message: "success", region });
});

// Get all Regions
const getRegions = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  const regions = await prisma.region.findMany({
    include: {
      _count: {
        select: { prices: true }
      }
    }
  });
  res.status(200).json({ message: "success", regions });
});

// Get a single Region by ID
const getRegion = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  const region = await prisma.region.findUnique({
    where: { id: req.params.id as string },
    include: {
      prices: {
        include: {
          product: true
        }
      }
    }
  });

  if (!region) {
    return next(new AppError("Region not found", 404));
  }

  res.status(200).json({ message: "success", region });
});

// Update a Region
const updateRegion = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  const regionId = req.params.id as string;
  const { name, currencyCode, taxRate } = req.body;

  const existing = await prisma.region.findUnique({ where: { id: regionId } });
  if (!existing) {
    return next(new AppError("Region not found", 404));
  }

  if (name && name !== existing.name) {
    const duplicate = await prisma.region.findUnique({ where: { name } });
    if (duplicate) {
      return next(new AppError(`Region with name "${name}" already exists`, 409));
    }
  }

  const updated = await prisma.region.update({
    where: { id: regionId },
    data: {
      name: name || undefined,
      currencyCode: currencyCode ? currencyCode.toUpperCase() : undefined,
      taxRate: taxRate !== undefined ? parseFloat(taxRate) : undefined,
    },
  });

  res.status(200).json({ message: "success", region: updated });
});

// Delete a Region
const deleteRegion = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  const regionId = req.params.id as string;

  const existing = await prisma.region.findUnique({ where: { id: regionId } });
  if (!existing) {
    return next(new AppError("Region not found", 404));
  }

  await prisma.region.delete({ where: { id: regionId } });

  res.status(200).json({ message: "success" });
});

// Add/Update a Product's price for a specific Region
const addProductPrice = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  const regionId = req.params.id as string;
  const { productId, amount } = req.body;

  const region = await prisma.region.findUnique({ where: { id: regionId } });
  if (!region) {
    return next(new AppError("Region not found", 404));
  }

  const product = await prisma.product.findUnique({ where: { id: productId, deletedAt: null } });
  if (!product) {
    return next(new AppError("Product not found", 404));
  }

  // Upsert the price
  const price = await prisma.productPrice.upsert({
    where: {
      productId_regionId: {
        productId,
        regionId,
      },
    },
    update: {
      amount: parseFloat(amount),
    },
    create: {
      productId,
      regionId,
      amount: parseFloat(amount),
    },
  });

  res.status(200).json({ message: "success", price });
});

export {
  createRegion,
  getRegions,
  getRegion,
  updateRegion,
  deleteRegion,
  addProductPrice,
};
