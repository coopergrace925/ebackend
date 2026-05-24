import { evaluateCoupon, CartItemWithProduct } from "../../src/utils/promotionEngine.js";
import { Coupon, CouponType } from "@prisma/client";

describe("Promotion Engine Unit Tests", () => {
  let mockItems: CartItemWithProduct[];
  let baseCoupon: Partial<Coupon>;

  beforeEach(() => {
    mockItems = [
      {
        productId: "prod-1",
        quantity: 2,
        price: 50, // subtotal = 100
        product: {
          categoryId: "cat-1",
          subcategoryId: "subcat-1"
        }
      },
      {
        productId: "prod-2",
        quantity: 1,
        price: 150, // subtotal = 150
        product: {
          categoryId: "cat-2",
          subcategoryId: "subcat-2"
        }
      }
    ];

    baseCoupon = {
      id: "coupon-123",
      code: "TESTCOUPON",
      type: CouponType.PERCENTAGE,
      discount: 10,
      expires: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24h from now
      startsAt: new Date(Date.now() - 24 * 60 * 60 * 1000), // 24h ago
      minCartValue: 100,
      usageLimit: null,
      usedCount: 0,
      productRestrictions: [],
      categoryRestrictions: [],
      subcategoryRestrictions: [],
      deletedAt: null
    };
  });

  describe("Basic Validations", () => {
    it("should succeed with a valid coupon and calculate percentage discount", () => {
      const discountValue = evaluateCoupon(baseCoupon as Coupon, mockItems);
      // Total price is 250 (100 + 150). 10% discount = 25
      expect(discountValue).toBe(25);
    });

    it("should fail if the coupon has expired", () => {
      baseCoupon.expires = new Date(Date.now() - 1000); // 1s ago
      expect(() => evaluateCoupon(baseCoupon as Coupon, mockItems)).toThrow("Coupon has expired");
    });

    it("should fail if the coupon startsAt is in the future", () => {
      baseCoupon.startsAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h future
      expect(() => evaluateCoupon(baseCoupon as Coupon, mockItems)).toThrow("Coupon is not active yet");
    });

    it("should fail if the coupon is marked deleted", () => {
      baseCoupon.deletedAt = new Date();
      expect(() => evaluateCoupon(baseCoupon as Coupon, mockItems)).toThrow("Coupon has been deleted");
    });

    it("should fail if usage limit has been reached", () => {
      baseCoupon.usageLimit = 5;
      baseCoupon.usedCount = 5;
      expect(() => evaluateCoupon(baseCoupon as Coupon, mockItems)).toThrow("Coupon usage limit has been reached");
    });

    it("should fail if the cart subtotal is less than minCartValue", () => {
      baseCoupon.minCartValue = 300; // Mock subtotal is 250
      expect(() => evaluateCoupon(baseCoupon as Coupon, mockItems)).toThrow("Minimum cart value of 300 is required");
    });
  });

  describe("Restrictions Evaluation", () => {
    it("should apply discount only to restricted products", () => {
      baseCoupon.productRestrictions = ["prod-1"];
      const discountValue = evaluateCoupon(baseCoupon as Coupon, mockItems);
      // Mock subtotal for prod-1 is 100. 10% discount = 10
      expect(discountValue).toBe(10);
    });

    it("should apply discount only to restricted categories", () => {
      baseCoupon.categoryRestrictions = ["cat-2"];
      const discountValue = evaluateCoupon(baseCoupon as Coupon, mockItems);
      // Mock subtotal for cat-2 is 150. 10% discount = 15
      expect(discountValue).toBe(15);
    });

    it("should apply discount only to restricted subcategories", () => {
      baseCoupon.subcategoryRestrictions = ["subcat-1"];
      const discountValue = evaluateCoupon(baseCoupon as Coupon, mockItems);
      // Mock subtotal for subcat-1 is 100. 10% discount = 10
      expect(discountValue).toBe(10);
    });

    it("should fail if none of the cart items match the restrictions", () => {
      baseCoupon.productRestrictions = ["prod-other"];
      expect(() => evaluateCoupon(baseCoupon as Coupon, mockItems)).toThrow("None of the items in your cart are eligible");
    });
  });

  describe("Discount Type Calculations", () => {
    it("should calculate fixed amount discount", () => {
      baseCoupon.type = CouponType.FIXED_AMOUNT;
      baseCoupon.discount = 45;
      const discountValue = evaluateCoupon(baseCoupon as Coupon, mockItems);
      expect(discountValue).toBe(45);
    });

    it("should cap fixed amount discount at eligible items subtotal", () => {
      baseCoupon.type = CouponType.FIXED_AMOUNT;
      baseCoupon.discount = 120;
      baseCoupon.productRestrictions = ["prod-1"]; // eligible subtotal is 100
      const discountValue = evaluateCoupon(baseCoupon as Coupon, mockItems);
      expect(discountValue).toBe(100);
    });
  });
});
