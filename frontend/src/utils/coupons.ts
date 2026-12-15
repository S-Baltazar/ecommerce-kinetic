export type CouponType = "percent" | "fixed";

export interface StoreCoupon {
  code: string;
  type: CouponType;
  value: number;
  description: string;
  active: boolean;
}

const STORAGE_KEY = "kinetic_store_coupons";

const DEFAULT_COUPONS: StoreCoupon[] = [
  {
    code: "NAVIDAD10",
    type: "percent",
    value: 10,
    description: "10% OFF Especial Navidad Gamer",
    active: true,
  },
  {
    code: "KINETIC15",
    type: "percent",
    value: 15,
    description: "15% OFF en hardware seleccionado",
    active: true,
  },
  {
    code: "RYZEN20",
    type: "percent",
    value: 20,
    description: "20% OFF Promo Procesadores & Setup",
    active: true,
  },
  {
    code: "GIFT25000",
    type: "fixed",
    value: 25000,
    description: "Gift Card de $25.000 ARS",
    active: true,
  },
  {
    code: "KINETIC50000",
    type: "fixed",
    value: 50000,
    description: "Gift Card de $50.000 ARS",
    active: true,
  },
];

export function getStoreCoupons(): StoreCoupon[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_COUPONS));
      return DEFAULT_COUPONS;
    }
    const parsed = JSON.parse(raw) as StoreCoupon[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_COUPONS;
  } catch {
    return DEFAULT_COUPONS;
  }
}

export function saveStoreCoupons(coupons: StoreCoupon[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(coupons));
}

export function findValidCoupon(rawCode: string): StoreCoupon | null {
  const clean = rawCode.trim().toUpperCase();
  if (!clean) return null;
  const coupons = getStoreCoupons();
  return coupons.find((c) => c.code === clean && c.active) ?? null;
}

export function computeCouponDiscount(coupon: StoreCoupon | null, total: number): number {
  if (!coupon || total <= 0) return 0;
  if (coupon.type === "percent") {
    return Math.round((total * coupon.value) / 100);
  }
  return Math.min(total, coupon.value);
}
