import { Request, Response, NextFunction } from "express";
import { catchAsyncError } from "../../utils/catchAsyncError.js";
import { AppError } from "../../utils/AppError.js";
import { prisma } from "./../../../Database/dbConnection.js";
import { evaluateCoupon } from "../../utils/promotionEngine.js";

interface AuthenticatedRequest extends Request {
  user: {
    id: string;
    [key: string]: unknown;
  };
}

async function recalculateCart(cartId: string): Promise<any> {
  const cart = await prisma.cart.findUnique({
    where: { id: cartId },
    include: {
      items: {
        include: {
          product: {
            include: {
              prices: true
            }
          }
        }
      },
      coupon: true,
      region: true
    }
  });

  if (!cart) return null;

  // Sync / update item prices based on the cart's region
  for (const item of cart.items) {
    let resolvedPrice = item.product.price;
    if (cart.regionId) {
      const regionPrice = item.product.prices.find(p => p.regionId === cart.regionId);
      if (regionPrice) {
        resolvedPrice = regionPrice.amount;
      }
    }

    if (item.price !== resolvedPrice) {
      item.price = resolvedPrice; // update in-memory
      await prisma.cartItem.update({
        where: { id: item.id },
        data: { price: resolvedPrice }
      });
    }
  }

  // Calculate base subtotal
  let baseSubtotal = 0;
  cart.items.forEach((item) => {
    baseSubtotal += item.quantity * item.price;
  });

  let discount = 0;
  let couponId = cart.couponId;

  // Evaluate coupon rules if coupon exists
  if (cart.coupon) {
    try {
      discount = evaluateCoupon(cart.coupon, cart.items);
    } catch (error) {
      console.log(`Coupon ${cart.coupon.code} invalidated for cart ${cart.id}:`, (error as Error).message);
      couponId = null;
      discount = 0;
    }
  }

  // Apply tax
  const taxRate = cart.region?.taxRate || 0;
  const subtotalAfterDiscount = baseSubtotal - discount;
  const taxTotal = subtotalAfterDiscount * taxRate;

  const totalPrice = Number((baseSubtotal * (1 + taxRate)).toFixed(2));
  const totalPriceAfterDiscount = Number((subtotalAfterDiscount + taxTotal).toFixed(2));

  // Update cart database record
  const updatedCart = await prisma.cart.update({
    where: { id: cartId },
    data: {
      totalPrice,
      totalPriceAfterDiscount,
      discount,
      couponId
    },
    include: {
      items: {
        include: {
          product: true
        }
      },
      coupon: true,
      region: true
    }
  });

  return updatedCart;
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
  });

  // Resolve regionId
  let regionId = req.body.regionId || cart?.regionId;
  if (!regionId) {
    const firstRegion = await prisma.region.findFirst();
    if (firstRegion) {
      regionId = firstRegion.id;
    }
  }

  // Resolve product price based on region
  let resolvedPrice = product.price;
  if (regionId) {
    const regionPrice = await prisma.productPrice.findUnique({
      where: {
        productId_regionId: {
          productId: req.body.productId,
          regionId
        }
      }
    });
    if (regionPrice) {
      resolvedPrice = regionPrice.amount;
    }
  }

  if (!cart) {
    const newCart = await prisma.cart.create({
      data: {
        userId: req.user.id,
        regionId,
        items: {
          create: [{
            productId: req.body.productId,
            quantity: req.body.quantity || 1,
            price: resolvedPrice
          }]
        }
      },
      include: { items: true }
    });
    const updated = await recalculateCart(newCart.id);
    return res.status(201).json({ message: "success", result: updated });
  }

  // If cart already exists but doesn't have region, or region changes, update it
  if (req.body.regionId && req.body.regionId !== cart.regionId) {
    await prisma.cart.update({
      where: { id: cart.id },
      data: { regionId: req.body.regionId }
    });
    cart.regionId = req.body.regionId;
  }

  const existingItem = cart.items.find(item => item.productId === req.body.productId);
  
  if (existingItem) {
    await prisma.cartItem.update({
      where: { id: existingItem.id },
      data: {
        quantity: existingItem.quantity + (req.body.quantity || 1),
        price: resolvedPrice
      }
    });
  } else {
    await prisma.cartItem.create({
      data: {
        cartId: cart.id,
        productId: req.body.productId,
        quantity: req.body.quantity || 1,
        price: resolvedPrice
      }
    });
  }

  const updated = await recalculateCart(cart.id);
  res.status(201).json({ message: "success", result: updated });
});

const removeProductFromCart = catchAsyncError(async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const item = await prisma.cartItem.findUnique({
    where: { id: req.params.id as string }
  });
  if (!item) return next(new AppError("Cart item not found", 404));

  await prisma.cartItem.delete({
    where: { id: req.params.id as string }
  });

  const cart = await prisma.cart.findUnique({
    where: { userId: req.user.id }
  });

  if (!cart) return next(new AppError("Cart not found", 404));

  const updated = await recalculateCart(cart.id);
  res.status(200).json({ message: "success", cart: updated });
});

const updateProductQuantity = catchAsyncError(async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const product = await prisma.product.findUnique({
    where: { id: req.params.id as string, deletedAt: null }
  });
  
  if (!product) return next(new AppError("Product was not found", 404));

  const cart = await prisma.cart.findUnique({
    where: { userId: req.user.id },
    include: { items: true }
  });

  if (!cart) return next(new AppError("Cart not found", 404));

  const item = cart.items.find(elm => elm.productId === (req.params.id as string));
  
  if (item) {
    await prisma.cartItem.update({
      where: { id: item.id },
      data: { quantity: req.body.quantity }
    });
  }

  const updated = await recalculateCart(cart.id);
  res.status(201).json({ message: "success", cart: updated });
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
    include: { items: { include: { product: true } } }
  });

  if (!cart) return next(new AppError("Cart not found", 404));

  try {
    // Validate the coupon with cart items
    evaluateCoupon(coupon, cart.items);
    
    // Save coupon connection first
    await prisma.cart.update({
      where: { id: cart.id },
      data: { couponId: coupon.id }
    });

    const updated = await recalculateCart(cart.id);
    res.status(201).json({ message: "success", cart: updated });
  } catch (err: any) {
    return next(new AppError(err.message, 400));
  }
});

const getLoggedUserCart = catchAsyncError(async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const cart = await prisma.cart.findUnique({
    where: { userId: req.user.id },
    include: { 
      items: {
        include: { product: true }
      },
      coupon: true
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
