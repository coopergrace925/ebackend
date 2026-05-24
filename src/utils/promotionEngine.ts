import { Coupon, CouponType } from "@prisma/client";

export interface CartItemWithProduct {
  productId: string;
  quantity: number;
  price: number;
  product?: {
    categoryId: string;
    subcategoryId: string;
  } | null;
}

export function evaluateCoupon(coupon: Coupon, items: CartItemWithProduct[]): number {
  const now = new Date();

  // 1. Expiration check
  if (coupon.expires && coupon.expires <= now) {
    throw new Error("Coupon has expired");
  }

  // 2. Start date check
  if (coupon.startsAt && coupon.startsAt > now) {
    throw new Error("Coupon is not active yet");
  }

  // 3. Deletion check
  if (coupon.deletedAt) {
    throw new Error("Coupon has been deleted");
  }

  // 4. Usage limit check
  if (coupon.usageLimit !== null && coupon.usageLimit !== undefined && coupon.usedCount >= coupon.usageLimit) {
    throw new Error("Coupon usage limit has been reached");
  }

  // 5. Calculate base subtotal
  const baseSubtotal = items.reduce((acc, item) => acc + (item.quantity * item.price), 0);

  // 6. Minimum cart value check
  if (baseSubtotal < coupon.minCartValue) {
    throw new Error(`Minimum cart value of ${coupon.minCartValue} is required to use this coupon`);
  }

  // 7. Filter eligible items based on restrictions
  const hasProductRestrictions = coupon.productRestrictions && coupon.productRestrictions.length > 0;
  const hasCategoryRestrictions = coupon.categoryRestrictions && coupon.categoryRestrictions.length > 0;
  const hasSubcategoryRestrictions = coupon.subcategoryRestrictions && coupon.subcategoryRestrictions.length > 0;

  const eligibleItems = items.filter(item => {
    // Product restriction check
    if (hasProductRestrictions && !coupon.productRestrictions.includes(item.productId)) {
      return false;
    }
    // Category restriction check
    if (hasCategoryRestrictions) {
      const catId = item.product?.categoryId;
      if (!catId || !coupon.categoryRestrictions.includes(catId)) {
        return false;
      }
    }
    // Subcategory restriction check
    if (hasSubcategoryRestrictions) {
      const subcatId = item.product?.subcategoryId;
      if (!subcatId || !coupon.subcategoryRestrictions.includes(subcatId)) {
        return false;
      }
    }
    return true;
  });

  if (eligibleItems.length === 0) {
    throw new Error("None of the items in your cart are eligible for this coupon");
  }

  // 8. Calculate eligible subtotal
  const eligibleSubtotal = eligibleItems.reduce((acc, item) => acc + (item.quantity * item.price), 0);

  // 9. Calculate discount
  let discountValue = 0;
  if (coupon.type === CouponType.PERCENTAGE) {
    discountValue = (eligibleSubtotal * coupon.discount) / 100;
  } else if (coupon.type === CouponType.FIXED_AMOUNT) {
    discountValue = coupon.discount;
  }

  // Capped at the eligible subtotal
  if (discountValue > eligibleSubtotal) {
    discountValue = eligibleSubtotal;
  }

  return Number(discountValue.toFixed(2));
}
