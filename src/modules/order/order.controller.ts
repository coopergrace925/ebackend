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
  try {
    const order = await prisma.$transaction(async (tx) => {
      const cart = await tx.cart.findUnique({
        where: { id: req.params.id as string },
        include: { items: true }
      });

      if (!cart) throw new AppError("Cart not found", 404);

      // Verify product quantities (stock levels)
      for (const item of cart.items) {
        const product = await tx.product.findUnique({
          where: { id: item.productId }
        });
        if (!product || product.quantity < item.quantity) {
          throw new AppError(`Product ${product?.title || item.productId} is out of stock`, 400);
        }
      }

      // Update product quantities
      for (const item of cart.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: {
            quantity: { decrement: item.quantity },
            sold: { increment: item.quantity }
          }
        });
      }

      // Increment coupon usage count if coupon applied
      if (cart.couponId) {
        await tx.coupon.update({
          where: { id: cart.couponId },
          data: { usedCount: { increment: 1 } }
        });
      }

      const totalOrderPrice = cart.totalPriceAfterDiscount || cart.totalPrice;

      const newOrder = await tx.order.create({
        data: {
          userId: req.user!.id,
          shippingAddress: req.body.shippingAddress,
          paymentMethod: 'CASH',
          totalOrderPrice,
          discount: cart.discount || 0,
          couponId: cart.couponId,
          items: {
            create: cart.items.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
              price: item.price,
              totalProductDiscount: item.totalProductDiscount
            }))
          }
        },
        include: { items: true }
      });

      // Delete cart
      await tx.cart.delete({ where: { id: cart.id } });

      return newOrder;
    });

    res.status(201).json({ message: "success", order });
  } catch (error: any) {
    return next(error);
  }
});

const getSpecificOrder = catchAsyncError(async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const order = await prisma.order.findFirst({
    where: { userId: req.user!.id, deletedAt: null },
    include: {
      items: {
        include: { product: true }
      },
      coupon: true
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
      },
      coupon: true
    }
  });

  res.status(200).json({ message: "success", orders });
});

const createCheckOutSession = catchAsyncError(async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const order = await prisma.$transaction(async (tx) => {
      const cart = await tx.cart.findUnique({
        where: { id: req.params.id as string },
        include: { items: true }
      });

      if (!cart) throw new AppError("Cart was not found", 404);

      // Verify product quantities (stock levels)
      for (const item of cart.items) {
        const product = await tx.product.findUnique({
          where: { id: item.productId }
        });
        if (!product || product.quantity < item.quantity) {
          throw new AppError(`Product ${product?.title || item.productId} is out of stock`, 400);
        }
      }

      // Update product quantities
      for (const item of cart.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: {
            quantity: { decrement: item.quantity },
            sold: { increment: item.quantity }
          }
        });
      }

      // Increment coupon usage count if coupon applied
      if (cart.couponId) {
        await tx.coupon.update({
          where: { id: cart.couponId },
          data: { usedCount: { increment: 1 } }
        });
      }

      const totalOrderPrice = cart.totalPriceAfterDiscount || cart.totalPrice;

      const newOrder = await tx.order.create({
        data: {
          userId: req.user!.id,
          shippingAddress: req.body.shippingAddress,
          paymentMethod: 'CARD',
          isPaid: false,
          totalOrderPrice,
          discount: cart.discount || 0,
          couponId: cart.couponId,
          items: {
            create: cart.items.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
              price: item.price,
              totalProductDiscount: item.totalProductDiscount
            }))
          }
        },
        include: { items: true }
      });

      // Delete cart
      await tx.cart.delete({ where: { id: cart.id } });

      return newOrder;
    });

    // Order created successfully, now create Stripe checkout session
    let sessions;
    try {
      sessions = await stripe.checkout.sessions.create({
        line_items: [
          {
            price_data: {
              currency: "egp",
              unit_amount: Math.round((order.totalOrderPrice || 0) * 100),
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
        client_reference_id: order.id,
        metadata: {
          orderId: order.id,
          ...(req.body.shippingAddress || {})
        },
      });
    } catch (stripeError: any) {
      // Saga Compensation: If Stripe fails to create the session, roll back DB changes manually
      console.error("Stripe session creation failed. Reverting order creation and restoring stock. Error:", stripeError.message);
      
      await prisma.$transaction(async (tx) => {
        // Restore stock
        for (const item of order.items) {
          await tx.product.update({
            where: { id: item.productId },
            data: {
              quantity: { increment: item.quantity },
              sold: { decrement: item.quantity }
            }
          });
        }
        // Decrement coupon count
        if (order.couponId) {
          await tx.coupon.update({
            where: { id: order.couponId },
            data: { usedCount: { decrement: 1 } }
          });
        }
        // Re-create the deleted cart
        const cartItems = order.items.map(item => ({
          productId: item.productId,
          quantity: item.quantity,
          price: item.price
        }));
        await tx.cart.create({
          data: {
            id: req.params.id as string,
            userId: req.user!.id,
            couponId: order.couponId,
            totalPrice: order.totalOrderPrice ? order.totalOrderPrice + (order.discount || 0) : 0,
            totalPriceAfterDiscount: order.totalOrderPrice,
            discount: order.discount,
            items: {
              create: cartItems
            }
          }
        });
        
        // Delete the created unpaid order
        await tx.order.delete({ where: { id: order.id } });
      });

      throw new AppError(`Stripe checkout failed: ${stripeError.message}`, 500);
    }

    res.json({ message: "success", sessions });
  } catch (error: any) {
    return next(error);
  }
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
  } else if (event.type === "checkout.session.expired") {
    await handleExpiredSession(event.data.object as Stripe.Checkout.Session, response);
  } else {
    console.log(`Unhandled event type ${event.type}`);
    response.status(200).send("Event ignored");
  }
});

async function handleCard(e: Stripe.Checkout.Session, res: Response) {
  try {
    const orderId = e.client_reference_id as string;
    if (!orderId) {
      return res.status(400).json({ message: "No client reference ID (order ID) provided in Stripe session." });
    }

    // Find and update the order to PAID state
    const order = await prisma.order.update({
      where: { id: orderId },
      data: {
        isPaid: true,
        paidAt: new Date()
      },
      include: { items: true }
    });

    console.log(`Successfully completed payment for order ${orderId}.`);
    return res.status(201).json({ message: "success", order });
  } catch (error: any) {
    console.error("Order payment completion failed. Error:", error.message);
    return res.status(400).json({ message: `Order payment completion failed: ${error.message}.` });
  }
}

async function handleExpiredSession(e: Stripe.Checkout.Session, res: Response) {
  try {
    const orderId = e.client_reference_id as string;
    if (!orderId) {
      return res.status(200).send("No client reference ID");
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true }
    });

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    // If order is already paid, do nothing
    if (order.isPaid) {
      return res.status(200).json({ message: "Order is already paid" });
    }

    // Saga Compensation: Release stock and coupon usage since payment expired
    await prisma.$transaction(async (tx) => {
      // Restore stock
      for (const item of order.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: {
            quantity: { increment: item.quantity },
            sold: { decrement: item.quantity }
          }
        });
      }
      // Decrement coupon count
      if (order.couponId) {
        await tx.coupon.update({
          where: { id: order.couponId },
          data: { usedCount: { decrement: 1 } }
        });
      }
      
      // Delete the unpaid expired order
      await tx.order.delete({ where: { id: orderId } });
    });

    console.log(`Successfully cancelled unpaid expired order ${orderId} and restored stock.`);
    return res.status(200).json({ message: "Order cancelled, stock restored" });
  } catch (error: any) {
    console.error("Failed to handle expired checkout session:", error.message);
    return res.status(500).json({ message: `Failed to cancel order: ${error.message}` });
  }
}

export {
  createCashOrder,
  getSpecificOrder,
  getAllOrders,
  createCheckOutSession,
  createOnlineOrder,
};
