import { jest } from '@jest/globals';

// We mock stripe BEFORE importing the controller
const mockConstructEvent = jest.fn() as any;
const mockRefundsCreate = jest.fn() as any;
const mockSessionsCreate = jest.fn() as any;

jest.unstable_mockModule('stripe', () => {
  return {
    default: jest.fn().mockImplementation(() => {
      return {
        checkout: {
          sessions: {
            create: mockSessionsCreate,
          },
        },
        webhooks: {
          constructEvent: mockConstructEvent,
        },
        refunds: {
          create: mockRefundsCreate,
        },
      };
    })
  };
});

import type { Request, Response } from 'express';
import { prisma } from '../../Database/dbConnection.js';

let createCashOrder: any;
let createOnlineOrder: any;
let createCheckOutSession: any;

describe('Order Controller Transaction & Saga Compensation Tests', () => {
  beforeAll(async () => {
    const module = await import('../../src/modules/order/order.controller.js');
    createCashOrder = module.createCashOrder;
    createOnlineOrder = module.createOnlineOrder;
    createCheckOutSession = module.createCheckOutSession;
  });
  let req: any;
  let res: Partial<Response>;
  let next: jest.Mock;
  let mockTx: any;

  beforeEach(() => {
    req = {};
    res = {
      status: jest.fn().mockReturnThis() as any,
      json: jest.fn() as any,
      send: jest.fn() as any,
    };
    next = jest.fn();

    // Reset mocks
    jest.clearAllMocks();

    mockTx = {
      cart: {
        findUnique: jest.fn(),
        delete: jest.fn(),
      },
      user: {
        findUnique: jest.fn(),
      },
      product: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      coupon: {
        update: jest.fn(),
      },
      order: {
        create: jest.fn(),
      },
    };

    // Mock prisma.$transaction to call the callback with mockTx
    jest.spyOn(prisma, '$transaction').mockImplementation(async (callback: any) => {
      return callback(mockTx);
    });
  });

  describe('createCashOrder', () => {
    it('should successfully place a cash order when stock is sufficient', async () => {
      req.params = { id: 'cart-123' };
      req.user = { id: 'user-123', email: 'user@test.com', role: 'USER', name: 'User' };
      req.body = { shippingAddress: { city: 'Cairo' } };

      const mockCart = {
        id: 'cart-123',
        userId: 'user-123',
        totalPrice: 200,
        totalPriceAfterDiscount: 180,
        discount: 20,
        couponId: 'coupon-123',
        items: [
          { productId: 'prod-1', quantity: 2, price: 100, totalProductDiscount: 0 }
        ]
      };

      const mockProduct = {
        id: 'prod-1',
        title: 'Product 1',
        quantity: 5,
      };

      const mockOrder = {
        id: 'order-123',
        userId: 'user-123',
        totalOrderPrice: 180,
      };

      mockTx.cart.findUnique.mockResolvedValue(mockCart);
      mockTx.product.findUnique.mockResolvedValue(mockProduct);
      mockTx.product.update.mockResolvedValue({});
      mockTx.coupon.update.mockResolvedValue({});
      mockTx.order.create.mockResolvedValue(mockOrder);
      mockTx.cart.delete.mockResolvedValue({});

      await createCashOrder(req as Request, res as Response, next as any);

      expect(prisma.$transaction).toHaveBeenCalled();
      expect(mockTx.cart.findUnique).toHaveBeenCalledWith({
        where: { id: 'cart-123' },
        include: { items: true }
      });
      expect(mockTx.product.findUnique).toHaveBeenCalledWith({
        where: { id: 'prod-1' }
      });
      expect(mockTx.product.update).toHaveBeenCalledWith({
        where: { id: 'prod-1' },
        data: {
          quantity: { decrement: 2 },
          sold: { increment: 2 }
        }
      });
      expect(mockTx.coupon.update).toHaveBeenCalledWith({
        where: { id: 'coupon-123' },
        data: { usedCount: { increment: 1 } }
      });
      expect(mockTx.order.create).toHaveBeenCalled();
      expect(mockTx.cart.delete).toHaveBeenCalledWith({
        where: { id: 'cart-123' }
      });

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({
        message: 'success',
        order: mockOrder
      });
    });

    it('should throw an error and rollback transaction if cart is not found', async () => {
      req.params = { id: 'cart-invalid' };
      req.user = { id: 'user-123', email: 'user@test.com', role: 'USER', name: 'User' };
      req.body = { shippingAddress: { city: 'Cairo' } };

      mockTx.cart.findUnique.mockResolvedValue(null);

      await createCashOrder(req as Request, res as Response, next as any);

      expect(next).toHaveBeenCalled();
      const error = next.mock.calls[0][0] as any;
      expect(error.statuscode).toBe(404);
      expect(error.message).toBe('Cart not found');
      expect(mockTx.order.create).not.toHaveBeenCalled();
    });

    it('should throw an error and rollback transaction if product is out of stock', async () => {
      req.params = { id: 'cart-123' };
      req.user = { id: 'user-123', email: 'user@test.com', role: 'USER', name: 'User' };
      req.body = { shippingAddress: { city: 'Cairo' } };

      const mockCart = {
        id: 'cart-123',
        userId: 'user-123',
        totalPrice: 200,
        totalPriceAfterDiscount: 200,
        items: [
          { productId: 'prod-1', quantity: 10, price: 100, totalProductDiscount: 0 }
        ]
      };

      const mockProduct = {
        id: 'prod-1',
        title: 'Product 1',
        quantity: 5, // less than 10
      };

      mockTx.cart.findUnique.mockResolvedValue(mockCart);
      mockTx.product.findUnique.mockResolvedValue(mockProduct);

      await createCashOrder(req as Request, res as Response, next as any);

      expect(next).toHaveBeenCalled();
      const error = next.mock.calls[0][0] as any;
      expect(error.statuscode).toBe(400);
      expect(error.message).toContain('is out of stock');
      expect(mockTx.product.update).not.toHaveBeenCalled();
      expect(mockTx.order.create).not.toHaveBeenCalled();
    });
  });

  describe('createCheckOutSession', () => {
    it('should successfully pre-create order and return checkout session', async () => {
      req.params = { id: 'cart-123' };
      req.user = { id: 'user-123', email: 'user@test.com', role: 'USER', name: 'User' };
      req.body = { shippingAddress: { city: 'Cairo' } };

      const mockCart = {
        id: 'cart-123',
        userId: 'user-123',
        totalPrice: 200,
        totalPriceAfterDiscount: 180,
        discount: 20,
        couponId: 'coupon-123',
        items: [
          { productId: 'prod-1', quantity: 2, price: 100, totalProductDiscount: 0 }
        ]
      };

      const mockProduct = {
        id: 'prod-1',
        title: 'Product 1',
        quantity: 5,
      };

      const mockOrder = {
        id: 'order-123',
        userId: 'user-123',
        totalOrderPrice: 180,
        discount: 20,
        couponId: 'coupon-123',
        items: [
          { productId: 'prod-1', quantity: 2, price: 100 }
        ]
      };

      mockTx.cart.findUnique.mockResolvedValue(mockCart);
      mockTx.product.findUnique.mockResolvedValue(mockProduct);
      mockTx.product.update.mockResolvedValue({});
      mockTx.coupon.update.mockResolvedValue({});
      mockTx.order.create.mockResolvedValue(mockOrder);
      mockTx.cart.delete.mockResolvedValue({});
      mockSessionsCreate.mockResolvedValue({ id: 'sess_123' });

      await createCheckOutSession(req as Request, res as Response, next as any);

      expect(prisma.$transaction).toHaveBeenCalled();
      expect(mockTx.order.create).toHaveBeenCalled();
      expect(mockSessionsCreate).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'success' }));
    });

    it('should trigger saga compensation to revert order and stock if Stripe session creation fails', async () => {
      req.params = { id: 'cart-123' };
      req.user = { id: 'user-123', email: 'user@test.com', role: 'USER', name: 'User' };
      req.body = { shippingAddress: { city: 'Cairo' } };

      const mockCart = {
        id: 'cart-123',
        userId: 'user-123',
        totalPrice: 200,
        totalPriceAfterDiscount: 180,
        discount: 20,
        couponId: 'coupon-123',
        items: [
          { productId: 'prod-1', quantity: 2, price: 100, totalProductDiscount: 0 }
        ]
      };

      const mockProduct = {
        id: 'prod-1',
        title: 'Product 1',
        quantity: 5,
      };

      const mockOrder = {
        id: 'order-123',
        userId: 'user-123',
        totalOrderPrice: 180,
        discount: 20,
        couponId: 'coupon-123',
        items: [
          { productId: 'prod-1', quantity: 2, price: 100 }
        ]
      };

      mockTx.cart.findUnique.mockResolvedValue(mockCart);
      mockTx.product.findUnique.mockResolvedValue(mockProduct);
      mockTx.product.update.mockResolvedValue({});
      mockTx.coupon.update.mockResolvedValue({});
      mockTx.order.create.mockResolvedValue(mockOrder);
      mockTx.cart.delete.mockResolvedValue({});
      mockTx.cart.create = (jest.fn() as any).mockResolvedValue({} as any);
      mockTx.order.delete = (jest.fn() as any).mockResolvedValue({} as any);

      mockSessionsCreate.mockRejectedValue(new Error('Stripe API error'));

      await createCheckOutSession(req as Request, res as Response, next as any);

      expect(prisma.$transaction).toHaveBeenCalledTimes(2);
      expect(mockTx.product.update).toHaveBeenCalledWith({
        where: { id: 'prod-1' },
        data: { quantity: { increment: 2 }, sold: { decrement: 2 } }
      });
      expect(mockTx.coupon.update).toHaveBeenCalledWith({
        where: { id: 'coupon-123' },
        data: { usedCount: { decrement: 1 } }
      });
      expect(mockTx.cart.create).toHaveBeenCalled();
      expect(mockTx.order.delete).toHaveBeenCalledWith({ where: { id: 'order-123' } });
      expect(next).toHaveBeenCalled();
      const error = next.mock.calls[0][0] as any;
      expect(error.message).toContain('Stripe checkout failed');
    });
  });

  describe('Stripe Webhook integration - completed & expired', () => {
    beforeEach(() => {
      mockTx.order.delete = jest.fn();
    });

    it('should mark pre-created order as paid when checkout.session.completed webhook is received', async () => {
      req.headers = { 'stripe-signature': 'mock-sig' };
      req.body = 'raw-body';

      const mockSession = {
        client_reference_id: 'order-123',
        customer_email: 'user@test.com',
        payment_intent: 'pi_test123',
        metadata: { orderId: 'order-123' }
      };

      mockConstructEvent.mockReturnValue({
        type: 'checkout.session.completed',
        data: { object: mockSession }
      });

      const mockOrder = { id: 'order-123', isPaid: true };
      jest.spyOn(prisma.order, 'update').mockResolvedValue(mockOrder as any);

      await createOnlineOrder(req as Request, res as Response, next as any);

      expect(mockConstructEvent).toHaveBeenCalled();
      expect(prisma.order.update).toHaveBeenCalledWith({
        where: { id: 'order-123' },
        data: { isPaid: true, paidAt: expect.any(Date) },
        include: { items: true }
      });
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({ message: 'success', order: mockOrder });
    });

    it('should cancel order and restore stock when checkout.session.expired webhook is received', async () => {
      req.headers = { 'stripe-signature': 'mock-sig' };
      req.body = 'raw-body';

      const mockSession = {
        client_reference_id: 'order-123',
        customer_email: 'user@test.com',
        metadata: { orderId: 'order-123' }
      };

      mockConstructEvent.mockReturnValue({
        type: 'checkout.session.expired',
        data: { object: mockSession }
      });

      const mockOrder = {
        id: 'order-123',
        isPaid: false,
        couponId: 'coupon-123',
        items: [
          { productId: 'prod-1', quantity: 2 }
        ]
      };

      jest.spyOn(prisma.order, 'findUnique').mockResolvedValue(mockOrder as any);

      await createOnlineOrder(req as Request, res as Response, next as any);

      expect(mockConstructEvent).toHaveBeenCalled();
      expect(prisma.order.findUnique).toHaveBeenCalledWith({
        where: { id: 'order-123' },
        include: { items: true }
      });
      expect(prisma.$transaction).toHaveBeenCalled();
      expect(mockTx.product.update).toHaveBeenCalledWith({
        where: { id: 'prod-1' },
        data: { quantity: { increment: 2 }, sold: { decrement: 2 } }
      });
      expect(mockTx.coupon.update).toHaveBeenCalledWith({
        where: { id: 'coupon-123' },
        data: { usedCount: { decrement: 1 } }
      });
      expect(mockTx.order.delete).toHaveBeenCalledWith({ where: { id: 'order-123' } });
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'Order cancelled, stock restored' }));
    });
  });
});
