import { Request, Response, NextFunction } from "express";
import { catchAsyncError } from "../../utils/catchAsyncError.js";
import { AppError } from "../../utils/AppError.js";
import { prisma } from "../../../Database/dbConnection.js";
import Stripe from "stripe";

interface AuthenticatedRequest extends Request {
  user?: { id: string; email: string; role: string; name: string };
}

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || "");

const createCashOrder = catchAsyncError(async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const cart = await prisma.cart.findUnique({
    where: { id: req.params.id as string },
    include: { items: true }
  });

  if (!cart) return next(new AppError("Cart not found", 404));

  const totalOrderPrice = cart.totalPriceAfterDiscount || cart.totalPrice;

  const order = await prisma.order.create({
    data: {
      userId: req.user!.id,
      shippingAddress: req.body.shippingAddress,
      paymentMethod: 'CASH',
      items: {
        create: (cart as any).items.map((item: any) => ({
          productId: item.productId,
          quantity: item.quantity,
          price: item.price,
          totalProductDiscount: item.totalProductDiscount
        }))
      }
    },
    include: { items: true }
  });

  // Update product quantities
  for (const item of (cart as any).items) {
    await prisma.product.update({
      where: { id: item.productId },
      data: {
        quantity: { decrement: item.quantity },
        sold: { increment: item.quantity }
      }
    });
  }

  // Delete cart
  await prisma.cart.delete({ where: { id: cart.id } });

  res.status(201).json({ message: "success", order });
});

const getSpecificOrder = catchAsyncError(async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const order = await prisma.order.findFirst({
    where: { userId: req.user!.id, deletedAt: null },
    include: {
      items: {
        include: { product: true }
      }
    }
  });

  res.status(200).json({ message: "success", order });
});

const getAllOrders = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
  const orders = await prisma.order.findMany({
    where: { deletedAt: null },
    include: {
      items: {
        include: { product: true }
      }
    }
  });

  res.status(200).json({ message: "success", orders });
});

const createCheckOutSession = catchAsyncError(async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const cart = await prisma.cart.findUnique({
    where: { id: req.params.id as string },
    include: { items: true }
  });

  if (!cart) return next(new AppError("Cart was not found", 404));

  const totalOrderPrice = (cart.totalPriceAfterDiscount ?? cart.totalPrice) || 0;

  const sessions = await stripe.checkout.sessions.create({
    line_items: [
      {
        price_data: {
          currency: "egp",
          unit_amount: totalOrderPrice * 100,
          product_data: {
            name: req.user!.name,
          },
        },
        quantity: 1,
      },
    ],
    mode: "payment",
    success_url: process.env.STRIPE_SUCCESS_URL || "https://github.com/AbdeIkader",
    cancel_url: process.env.STRIPE_CANCEL_URL || "https://www.linkedin.com/in/abdelrahman-abdelkader-259781215/",
    customer_email: req.user!.email,
    client_reference_id: req.params.id as string,
    metadata: req.body.shippingAddress,
  });

  res.json({ message: "success", sessions });
});

const createOnlineOrder = catchAsyncError(async (request: Request, response: Response): Promise<void> => {
  const sig = (request.headers["stripe-signature"] as string | string[]).toString();
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      request.body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET || "***REMOVED***"
    );
  } catch (err: any) {
    response.status(400).send(`Webhook Error: ${err.message}`);
    return;
  }

  if (event.type === "checkout.session.completed") {
    await handleCard(event.data.object as Stripe.Checkout.Session, response);
  } else {
    console.log(`Unhandled event type ${event.type}`);
  }
});

async function handleCard(e: Stripe.Checkout.Session, res: Response) {
  const cart = await prisma.cart.findUnique({
    where: { id: e.client_reference_id as string },
    include: { items: true }
  });

  if (!cart) return res.status(404).json({ message: "Cart not found" });

  const user = await prisma.user.findUnique({
    where: { email: e.customer_email as string }
  });

  const order = await prisma.order.create({
    data: {
      userId: user!.id,
      shippingAddress: e.metadata as any,
      paymentMethod: 'CARD',
      isPaid: true,
      paidAt: new Date(),
      items: {
        create: cart.items.map(item => ({
          productId: item.productId,
          quantity: item.quantity,
          price: item.price,
          totalProductDiscount: item.totalProductDiscount
        }))
      }
    }
  });

  // Update product quantities
  for (const item of cart.items) {
    await prisma.product.update({
      where: { id: item.productId },
      data: {
        quantity: { decrement: item.quantity },
        sold: { increment: item.quantity }
      }
    });
  }

  // Delete cart
  await prisma.cart.delete({ where: { userId: user!.id } });

  return res.status(201).json({ message: "success", order });
}

export {
  createCashOrder,
  getSpecificOrder,
  getAllOrders,
  createCheckOutSession,
  createOnlineOrder,
};
