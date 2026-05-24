import { jest } from '@jest/globals';
import type { Request, Response } from 'express';
import { prisma } from '../../Database/dbConnection.js';

// We import controllers
import {
  createRegion,
  getRegions,
  getRegion,
  updateRegion,
  deleteRegion,
  addProductPrice
} from '../../src/modules/region/region.controller.js';

import {
  addProductToCart
} from '../../src/modules/cart/cart.controller.js';

describe('Region Controller & Cart Integration Unit Tests', () => {
  let req: any;
  let res: Partial<Response>;
  let next: jest.Mock;

  beforeEach(() => {
    req = {};
    res = {
      status: jest.fn().mockReturnThis() as any,
      json: jest.fn() as any,
    };
    next = jest.fn();
    jest.restoreAllMocks();
  });

  describe('createRegion', () => {
    it('should return 409 if region name already exists', async () => {
      req.body = { name: 'Europe', currencyCode: 'EUR', taxRate: 0.2 };
      jest.spyOn(prisma.region, 'findUnique').mockResolvedValue({ id: 'reg-1', name: 'Europe' } as any);

      await createRegion(req as Request, res as Response, next as any);

      expect(next).toHaveBeenCalled();
      const error = next.mock.calls[0][0] as any;
      expect(error.statuscode).toBe(409);
      expect(error.message).toContain('already exists');
    });

    it('should successfully create region with capitalized currency code', async () => {
      req.body = { name: 'US', currencyCode: 'usd', taxRate: '0.08' };
      jest.spyOn(prisma.region, 'findUnique').mockResolvedValue(null);
      jest.spyOn(prisma.region, 'create').mockResolvedValue({
        id: 'reg-2',
        name: 'US',
        currencyCode: 'USD',
        taxRate: 0.08
      } as any);

      await createRegion(req as Request, res as Response, next as any);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({
        message: 'success',
        region: expect.objectContaining({
          name: 'US',
          currencyCode: 'USD',
          taxRate: 0.08
        })
      });
    });
  });

  describe('getRegions', () => {
    it('should list all regions', async () => {
      const mockRegions = [
        { id: '1', name: 'EU', currencyCode: 'EUR', taxRate: 0.2 },
        { id: '2', name: 'US', currencyCode: 'USD', taxRate: 0.08 }
      ];
      jest.spyOn(prisma.region, 'findMany').mockResolvedValue(mockRegions as any);

      await getRegions(req as Request, res as Response, next as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        message: 'success',
        regions: mockRegions
      });
    });
  });

  describe('getRegion', () => {
    it('should return 404 if region not found', async () => {
      req.params = { id: 'invalid-id' };
      jest.spyOn(prisma.region, 'findUnique').mockResolvedValue(null);

      await getRegion(req as Request, res as Response, next as any);

      expect(next).toHaveBeenCalled();
      const error = next.mock.calls[0][0] as any;
      expect(error.statuscode).toBe(404);
    });

    it('should return region details by id', async () => {
      req.params = { id: 'reg-1' };
      const mockRegion = {
        id: 'reg-1',
        name: 'EU',
        currencyCode: 'EUR',
        taxRate: 0.2,
        prices: []
      };
      jest.spyOn(prisma.region, 'findUnique').mockResolvedValue(mockRegion as any);

      await getRegion(req as Request, res as Response, next as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        message: 'success',
        region: mockRegion
      });
    });
  });

  describe('updateRegion', () => {
    it('should return 404 if region not found', async () => {
      req.params = { id: 'invalid-id' };
      req.body = { name: 'EU-New' };
      jest.spyOn(prisma.region, 'findUnique').mockResolvedValue(null);

      await updateRegion(req as Request, res as Response, next as any);

      expect(next).toHaveBeenCalled();
      const error = next.mock.calls[0][0] as any;
      expect(error.statuscode).toBe(404);
    });

    it('should return 409 if renaming to existing region name', async () => {
      req.params = { id: 'reg-1' };
      req.body = { name: 'US' };
      jest.spyOn(prisma.region, 'findUnique')
        .mockResolvedValueOnce({ id: 'reg-1', name: 'EU' } as any) // first call find existing
        .mockResolvedValueOnce({ id: 'reg-2', name: 'US' } as any); // second call check duplicate

      await updateRegion(req as Request, res as Response, next as any);

      expect(next).toHaveBeenCalled();
      const error = next.mock.calls[0][0] as any;
      expect(error.statuscode).toBe(409);
    });

    it('should successfully update region', async () => {
      req.params = { id: 'reg-1' };
      req.body = { name: 'EU-Updated', taxRate: 0.22 };
      jest.spyOn(prisma.region, 'findUnique')
        .mockResolvedValueOnce({ id: 'reg-1', name: 'EU' } as any)
        .mockResolvedValueOnce(null);
      jest.spyOn(prisma.region, 'update').mockResolvedValue({
        id: 'reg-1',
        name: 'EU-Updated',
        currencyCode: 'EUR',
        taxRate: 0.22
      } as any);

      await updateRegion(req as Request, res as Response, next as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        message: 'success',
        region: expect.objectContaining({
          name: 'EU-Updated',
          taxRate: 0.22
        })
      });
    });
  });

  describe('deleteRegion', () => {
    it('should return 404 if region not found', async () => {
      req.params = { id: 'invalid-id' };
      jest.spyOn(prisma.region, 'findUnique').mockResolvedValue(null);

      await deleteRegion(req as Request, res as Response, next as any);

      expect(next).toHaveBeenCalled();
      const error = next.mock.calls[0][0] as any;
      expect(error.statuscode).toBe(404);
    });

    it('should successfully delete region', async () => {
      req.params = { id: 'reg-1' };
      jest.spyOn(prisma.region, 'findUnique').mockResolvedValue({ id: 'reg-1' } as any);
      jest.spyOn(prisma.region, 'delete').mockResolvedValue({} as any);

      await deleteRegion(req as Request, res as Response, next as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({ message: 'success' });
    });
  });

  describe('addProductPrice', () => {
    it('should return 404 if region not found', async () => {
      req.params = { id: 'invalid-id' };
      req.body = { productId: 'prod-1', amount: 120 };
      jest.spyOn(prisma.region, 'findUnique').mockResolvedValue(null);

      await addProductPrice(req as Request, res as Response, next as any);

      expect(next).toHaveBeenCalled();
      const error = next.mock.calls[0][0] as any;
      expect(error.statuscode).toBe(404);
    });

    it('should return 404 if product not found', async () => {
      req.params = { id: 'reg-1' };
      req.body = { productId: 'invalid-id', amount: 120 };
      jest.spyOn(prisma.region, 'findUnique').mockResolvedValue({ id: 'reg-1' } as any);
      jest.spyOn(prisma.product, 'findUnique').mockResolvedValue(null);

      await addProductPrice(req as Request, res as Response, next as any);

      expect(next).toHaveBeenCalled();
      const error = next.mock.calls[0][0] as any;
      expect(error.statuscode).toBe(404);
    });

    it('should successfully upsert product price for region', async () => {
      req.params = { id: 'reg-1' };
      req.body = { productId: 'prod-1', amount: 120 };
      jest.spyOn(prisma.region, 'findUnique').mockResolvedValue({ id: 'reg-1' } as any);
      jest.spyOn(prisma.product, 'findUnique').mockResolvedValue({ id: 'prod-1' } as any);
      jest.spyOn(prisma.productPrice, 'upsert').mockResolvedValue({
        productId: 'prod-1',
        regionId: 'reg-1',
        amount: 120
      } as any);

      await addProductPrice(req as Request, res as Response, next as any);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        message: 'success',
        price: expect.objectContaining({
          productId: 'prod-1',
          regionId: 'reg-1',
          amount: 120
        })
      });
    });
  });

  describe('Region-Specific Pricing & Tax Calculations in Cart', () => {
    it('should resolve region price override and calculate correct taxes (subtotal * (1 + region.taxRate)) when adding product to new cart', async () => {
      req.user = { id: 'user-123' };
      req.body = { productId: 'prod-1', quantity: 2, regionId: 'reg-1' };

      const mockProduct = { id: 'prod-1', price: 100 };
      const mockRegionPrice = { productId: 'prod-1', regionId: 'reg-1', amount: 90 }; // region price overrides base 100
      const mockNewCart = { id: 'cart-123', userId: 'user-123', regionId: 'reg-1' };

      const mockCartAfterRecalculate = {
        id: 'cart-123',
        userId: 'user-123',
        regionId: 'reg-1',
        region: { id: 'reg-1', taxRate: 0.2 }, // 20% tax rate
        items: [
          {
            id: 'item-1',
            productId: 'prod-1',
            quantity: 2,
            price: 90,
            product: {
              id: 'prod-1',
              price: 100,
              prices: [
                { regionId: 'reg-1', amount: 90 }
              ]
            }
          }
        ],
        totalPrice: 216, // subtotal (180) * 1.20 = 216
        totalPriceAfterDiscount: 216,
        discount: 0,
        couponId: null
      };

      jest.spyOn(prisma.product, 'findUnique').mockResolvedValue(mockProduct as any);
      jest.spyOn(prisma.cart, 'findUnique').mockResolvedValue(null); // new cart
      jest.spyOn(prisma.productPrice, 'findUnique').mockResolvedValue(mockRegionPrice as any);
      jest.spyOn(prisma.cart, 'create').mockResolvedValue(mockNewCart as any);
      jest.spyOn(prisma.cartItem, 'update').mockResolvedValue({} as any);

      // In recalculateCart:
      jest.spyOn(prisma.cart, 'findUnique')
        .mockResolvedValueOnce(null) // first outer call
        .mockResolvedValueOnce(mockCartAfterRecalculate as any) // inside recalculateCart query
        .mockResolvedValueOnce(mockCartAfterRecalculate as any); // inside recalculateCart after update

      jest.spyOn(prisma.cart, 'update').mockResolvedValue(mockCartAfterRecalculate as any);

      await addProductToCart(req as Request, res as Response, next as any);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({
        message: 'success',
        result: expect.objectContaining({
          totalPrice: 216,
          totalPriceAfterDiscount: 216,
          discount: 0
        })
      });
    });

    it('should use base price if region does not have a price override, and apply correct taxRate', async () => {
      req.user = { id: 'user-123' };
      req.body = { productId: 'prod-1', quantity: 1, regionId: 'reg-1' };

      const mockProduct = { id: 'prod-1', price: 100 };
      const mockNewCart = { id: 'cart-123', userId: 'user-123', regionId: 'reg-1' };

      const mockCartAfterRecalculate = {
        id: 'cart-123',
        userId: 'user-123',
        regionId: 'reg-1',
        region: { id: 'reg-1', taxRate: 0.1 }, // 10% tax rate
        items: [
          {
            id: 'item-1',
            productId: 'prod-1',
            quantity: 1,
            price: 100, // fall back to base product price
            product: {
              id: 'prod-1',
              price: 100,
              prices: [] // no price overrides
            }
          }
        ],
        totalPrice: 110, // subtotal (100) * 1.10 = 110
        totalPriceAfterDiscount: 110,
        discount: 0,
        couponId: null
      };

      jest.spyOn(prisma.product, 'findUnique').mockResolvedValue(mockProduct as any);
      jest.spyOn(prisma.cart, 'findUnique').mockResolvedValue(null);
      jest.spyOn(prisma.productPrice, 'findUnique').mockResolvedValue(null); // no region override
      jest.spyOn(prisma.cart, 'create').mockResolvedValue(mockNewCart as any);

      // In recalculateCart:
      jest.spyOn(prisma.cart, 'findUnique')
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(mockCartAfterRecalculate as any)
        .mockResolvedValueOnce(mockCartAfterRecalculate as any);

      jest.spyOn(prisma.cart, 'update').mockResolvedValue(mockCartAfterRecalculate as any);

      await addProductToCart(req as Request, res as Response, next as any);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({
        message: 'success',
        result: expect.objectContaining({
          totalPrice: 110,
          totalPriceAfterDiscount: 110
        })
      });
    });
  });
});
