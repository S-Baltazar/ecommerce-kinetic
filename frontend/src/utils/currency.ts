const arsFormatter = new Intl.NumberFormat("es-AR", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/** Format a numeric/string ARS price like "$155.650". */
export function formatARS(value: string | number): string {
  const num = Number(value);
  if (!Number.isFinite(num)) return "$0";
  return `$${arsFormatter.format(Math.round(num))}`;
}

/** Compute reference list price (+12%) for credit card installments. */
export function calcListPrice(specialPrice: string | number): number {
  const num = Number(specialPrice);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 1.12);
}
