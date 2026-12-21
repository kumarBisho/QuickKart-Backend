export const PRODUCT_UNITS = [
  "PIECE",
  "KG",
  "GRAM",
  "LITRE",
  "ML",
  "PACK",
] as const;

export type ProductUnit = (typeof PRODUCT_UNITS)[number];

export const DISCRETE_PRODUCT_UNITS: ReadonlySet<ProductUnit> = new Set([
  "PIECE",
  "PACK",
]);
