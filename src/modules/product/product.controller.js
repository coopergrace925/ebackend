import slugify from "slugify";
import { catchAsyncError } from "../../utils/catchAsyncError.js";
import { AppError } from "../../utils/AppError.js";
import { prisma } from "./../../../Database/dbConnection.js";
import { ApiFeatures } from "../../utils/ApiFeatures.js";

const addProduct = catchAsyncError(async (req, res, next) => {
  req.body.imgCover = req.files.imgCover[0].filename;
  req.body.images = req.files.images.map((ele) => ele.filename);
  req.body.slug = slugify(req.body.title);

  const addProduct = await prisma.product.create({
    data: req.body
  });

  res.status(201).json({ message: "success", addProduct });
});

const getAllProducts = catchAsyncError(async (req, res, next) => {
  let apiFeature = new ApiFeatures(prisma.product, req.query)
    .pagination()
    .fields()
    .filteration()
    .search()
    .sort();
  const PAGE_NUMBER = apiFeature.queryString.page * 1 || 1;
  const getAllProducts = await apiFeature.prismaQuery({
    where: { deletedAt: null }
  });

  res.status(201).json({ page: PAGE_NUMBER, message: "success", getAllProducts });
});

const getSpecificProduct = catchAsyncError(async (req, res, next) => {
  const { id } = req.params;
  const getSpecificProduct = await prisma.product.findUnique({
    where: { id, deletedAt: null }
  });
  
  getSpecificProduct && res.status(201).json({ message: "success", getSpecificProduct });
  !getSpecificProduct && next(new AppError("Product was not found", 404));
});

const updateProduct = catchAsyncError(async (req, res, next) => {
  const { id } = req.params;
  if (req.body.title) {
    req.body.slug = slugify(req.body.title);
  }
  
  const updateProduct = await prisma.product.update({
    where: { id, deletedAt: null },
    data: req.body
  }).catch(() => null);

  updateProduct && res.status(201).json({ message: "success", updateProduct });
  !updateProduct && next(new AppError("Product was not found", 404));
});

const deleteProduct = catchAsyncError(async (req, res, next) => {
  const { id } = req.params;
  
  const Product = await prisma.product.update({
    where: { id, deletedAt: null },
    data: { deletedAt: new Date() }
  }).catch(() => null);

  Product && res.status(201).json({ message: "success", Product });
  !Product && next(new AppError("Product was not found", 404));
});

export {
  addProduct,
  getAllProducts,
  getSpecificProduct,
  updateProduct,
  deleteProduct,
};
