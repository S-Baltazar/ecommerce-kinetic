// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
  computeCouponDiscount,
  findValidCoupon,
  getStoreCoupons,
  saveStoreCoupons,
} from "./coupons";

describe("coupons utility", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("loads default coupons when localStorage is empty", () => {
    const coupons = getStoreCoupons();
    expect(coupons.length).toBeGreaterThanOrEqual(5);
    expect(coupons.some((c) => c.code === "NAVIDAD10")).toBe(true);
  });

  it("finds active coupon case-insensitively and ignores inactive ones", () => {
    const found = findValidCoupon("  navidad10 ");
    expect(found).not.toBeNull();
    expect(found?.value).toBe(10);

    saveStoreCoupons([
      {
        code: "INACTIVE50",
        type: "percent",
        value: 50,
        description: "Disabled",
        active: false,
      },
    ]);
    expect(findValidCoupon("INACTIVE50")).toBeNull();
  });

  it("computes percent and fixed discounts safely", () => {
    const percentCoupon = findValidCoupon("KINETIC15");
    expect(computeCouponDiscount(percentCoupon, 100000)).toBe(15000);

    const fixedCoupon = findValidCoupon("GIFT25000");
    expect(computeCouponDiscount(fixedCoupon, 100000)).toBe(25000);
    // Fixed discount cannot exceed order total
    expect(computeCouponDiscount(fixedCoupon, 10000)).toBe(10000);
    expect(computeCouponDiscount(fixedCoupon, 0)).toBe(0);
    expect(computeCouponDiscount(null, 50000)).toBe(0);
  });
});
