import { catchAsyncError } from "../../utils/catchAsyncError.js";
import { AppError } from "../../utils/AppError.js";
import { ApiFeatures } from "../../utils/ApiFeatures.js";
import { prisma } from "../../../Database/dbConnection.js";
import QRCode from "qrcode";

const createCoupon = catchAsyncError(async (req, res, next) => {
  const createCoupon = await prisma.coupon.create({
    data: req.body
  });

  res.status(201).json({ message: "success", createCoupon });
});

const getAllCoupons = catchAsyncError(async (req, res, next) => {
  let apiFeature = new ApiFeatures(prisma.coupon, req.query)
    .pagination()
    .fields()
    .filteration()
    .search()
    .sort();
  const PAGE_NUMBER = apiFeature.queryString.page * 1 || 1;
  const getAllCoupons = await apiFeature.prismaQuery({
    where: { deletedAt: null }
  });

  res.status(201).json({ page: PAGE_NUMBER, message: "success", getAllCoupons });
});

const getSpecificCoupon = catchAsyncError(async (req, res, next) => {
  const { id } = req.params;

  const getSpecificCoupon = await prisma.coupon.findUnique({
    where: { id, deletedAt: null }
  });

  if (!getSpecificCoupon) return next(new AppError("Coupon was not found", 404));

  const url = await QRCode.toDataURL(getSpecificCoupon.code);

  res.status(201).json({ message: "success", getSpecificCoupon, url });
});

const updateCoupon = catchAsyncError(async (req, res, next) => {
  const { id } = req.params;
  
  const updateCoupon = await prisma.coupon.update({
    where: { id, deletedAt: null },
    data: req.body
  }).catch(() => null);

  updateCoupon && res.status(201).json({ message: "success", updateCoupon });
  !updateCoupon && next(new AppError("Coupon was not found", 404));
});

const deleteCoupon = catchAsyncError(async (req, res, next) => {
  const { id } = req.params;
  
  const Coupon = await prisma.coupon.update({
    where: { id, deletedAt: null },
    data: { deletedAt: new Date() }
  }).catch(() => null);

  Coupon && res.status(201).json({ message: "success", Coupon });
  !Coupon && next(new AppError("Coupon was not found", 404));
});

export {
  createCoupon,
  getAllCoupons,
  getSpecificCoupon,
  updateCoupon,
  deleteCoupon,
};
