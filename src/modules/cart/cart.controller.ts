import { Request, Response, NextFunction } from "express";
import { catchAsyncError } from "../../utils/catchAsyncError.js";
import { AppError } from "../../utils/AppError.js";
import { prisma } from "./../../../Database/dbConnection.js";

interface AuthenticatedRequest extends Request {
  user: {
    id: string;
    [key: string]: unknown;
  };
}

interface CartWithItems {
  id: string;
  userId: string;
  items: Array<{ id: string; productId: string; quantity: number; price: number }>;
  discount?: number | null;
  totalPrice?: number | null;
  totalPriceAfterDiscount?: number | null;
  [key: string]: unknown;
}

function calcTotalPrice(cart: CartWithItems): number {
  let totalPrice = 0;
  cart.items.forEach((element) => {
    totalPrice += element.quantity * element.price;
  });
  return totalPrice;
}

const addProductToCart = catchAsyncError(async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const product = await prisma.product.findUnique({
    where: { id: req.body.productId, deletedAt: null },
    select: { price: true }
  });
  
  if (!product) return next(new AppError("Product was not found", 404));
  
  let cart = await prisma.cart.findUnique({
    where: { userId: req.user.id },
    include: { items: true }
  }) as CartWithItems | null;

  if (!cart) {
    cart = await prisma.cart.create({
      data: {
        userId: req.user.id,
        items: {
          create: [{
            productId: req.body.productId,
            quantity: req.body.quantity || 1,
            price: product.price
          }]
        }
      },
      include: { items: true }
    }) as CartWithItems;
    cart.totalPrice = calcTotalPrice(cart);
    await prisma.cart.update({
      where: { id: cart.id },
      data: { totalPrice: cart.totalPrice }
    });
    return res.status(201).json({ message: "success", result: cart });
  }

  const existingItem = cart.items.find(item => item.productId === req.body.productId);
  
  if (existingItem) {
    await prisma.cartItem.update({
      where: { id: existingItem.id },
      data: { quantity: existingItem.quantity + (req.body.quantity || 1) }
    });
  } else {
    await prisma.cartItem.create({
      data: {
        cartId: cart.id,
        productId: req.body.productId,
        quantity: req.body.quantity || 1,
        price: product.price
      }
    });
  }

  cart = await prisma.cart.findUnique({
    where: { id: cart.id },
    include: { items: true }
  }) as CartWithItems | null;
  
  const totalPrice = calcTotalPrice(cart!);
  const totalPriceAfterDiscount = cart!.discount 
    ? totalPrice - (totalPrice * cart!.discount) / 100 
    : null;

  await prisma.cart.update({
    where: { id: cart!.id },
    data: { totalPrice, totalPriceAfterDiscount }
  });

  res.status(201).json({ message: "success", result: cart });
});

const removeProductFromCart = catchAsyncError(async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  await prisma.cartItem.delete({
    where: { id: req.params.id as string }
  }).catch(() => null);

  const cart = await prisma.cart.findUnique({
    where: { userId: req.user.id },
    include: { items: true }
  }) as CartWithItems | null;

  if (!cart) return next(new AppError("Cart not found", 404));

  const totalPrice = calcTotalPrice(cart);
  const totalPriceAfterDiscount = cart.discount 
    ? totalPrice - (totalPrice * cart.discount) / 100 
    : null;

  await prisma.cart.update({
    where: { id: cart.id },
    data: { totalPrice, totalPriceAfterDiscount }
  });

  res.status(200).json({ message: "success", cart });
});

const updateProductQuantity = catchAsyncError(async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const product = await prisma.product.findUnique({
    where: { id: req.params.id as string, deletedAt: null }
  });
  
  if (!product) return next(new AppError("Product was not found", 404));

  const cart = await prisma.cart.findUnique({
    where: { userId: req.user.id },
    include: { items: true }
  }) as CartWithItems | null;

  const item = cart!.items.find(elm => elm.productId === (req.params.id as string));
  
  if (item) {
    await prisma.cartItem.update({
      where: { id: item.id },
      data: { quantity: req.body.quantity }
    });
  }

  const updatedCart = await prisma.cart.findUnique({
    where: { id: cart!.id },
    include: { items: true }
  }) as CartWithItems | null;

  const totalPrice = calcTotalPrice(updatedCart!);
  const totalPriceAfterDiscount = updatedCart!.discount 
    ? totalPrice - (totalPrice * updatedCart!.discount) / 100 
    : null;

  await prisma.cart.update({
    where: { id: cart!.id },
    data: { totalPrice, totalPriceAfterDiscount }
  });

  res.status(201).json({ message: "success", cart: updatedCart });
});

const applyCoupon = catchAsyncError(async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const coupon = await prisma.coupon.findFirst({
    where: {
      code: req.body.code,
      expires: { gt: new Date() },
      deletedAt: null
    }
  });

  if (!coupon) return next(new AppError("Invalid or expired coupon", 404));

  const cart = await prisma.cart.findUnique({
    where: { userId: req.user.id },
    include: { items: true }
  }) as CartWithItems | null;

  const totalPrice = calcTotalPrice(cart!);
  const totalPriceAfterDiscount = totalPrice - (totalPrice * coupon.discount) / 100;

  await prisma.cart.update({
    where: { id: cart!.id },
    data: { 
      discount: coupon.discount,
      totalPriceAfterDiscount 
    }
  });

  res.status(201).json({ message: "success", cart });
});

const getLoggedUserCart = catchAsyncError(async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const cart = await prisma.cart.findUnique({
    where: { userId: req.user.id },
    include: { 
      items: {
        include: { product: true }
      }
    }
  });

  res.status(200).json({ message: "success", cart });
});

export {
  addProductToCart,
  removeProductFromCart,
  updateProductQuantity,
  applyCoupon,
  getLoggedUserCart
};
