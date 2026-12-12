import { z } from "zod";

export const inventoryItemInput = z.object({
  sku: z.string().trim().min(1).max(64),
  name: z.string().trim().min(2).max(120),
  category: z.string().trim().max(80).default("General"),
  unit: z.enum(["kg","g","l","ml","piece","pack"]),
  reorderLevel: z.number().nonnegative().default(0),
  openingQuantity: z.number().nonnegative().default(0),
  openingUnitCost: z.number().nonnegative().default(0),
}).strict();

export const stockMovementInput = z.object({
  itemId: z.string().uuid(),
  type: z.enum(["receipt","issue","waste","adjustment"]),
  quantity: z.number().nonnegative(),
  unitCost: z.number().nonnegative().optional(),
  reference: z.string().trim().max(100).optional(),
  batchCode: z.string().trim().max(80).optional(),
  expiryDate: z.string().date().optional(),
  notes: z.string().trim().max(500).optional(),
}).strict();

export function applyInventoryMovement(currentQty:number, averageCost:number, input:z.infer<typeof stockMovementInput>) {
  if (!Number.isFinite(currentQty) || currentQty < 0 || !Number.isFinite(averageCost) || averageCost < 0) throw new Error("Invalid current stock state.");
  if (input.type === "receipt") {
    if (input.unitCost === undefined) throw new Error("Unit cost is required for stock receipts.");
    const nextQty = currentQty + input.quantity;
    const nextAverage = nextQty === 0 ? 0 : ((currentQty * averageCost) + (input.quantity * input.unitCost)) / nextQty;
    return { nextQty, nextAverageCost: round(nextAverage), movementValue: round(input.quantity * input.unitCost) };
  }
  if (input.type === "adjustment") {
    if (input.unitCost === undefined) throw new Error("Unit cost is required for stock adjustments.");
    return { nextQty: input.quantity, nextAverageCost: round(input.unitCost), movementValue: round((input.quantity-currentQty)*input.unitCost) };
  }
  if (input.quantity > currentQty) throw new Error("Insufficient stock for this movement.");
  return { nextQty: round(currentQty-input.quantity), nextAverageCost: averageCost, movementValue: round(input.quantity*averageCost) };
}
export function inventoryValuation(quantity:number, averageCost:number) {
  return { quantity: round(quantity), averageCost: round(averageCost), stockValue: round(quantity*averageCost) };
}
function round(n:number){return Math.round((n+Number.EPSILON)*10000)/10000;}

export function filterInventoryByCategory<T extends {category:string}>(items:T[],categoryFilter:string|null){
 if(!categoryFilter)return items;
 const target=categoryFilter.trim().toLowerCase();
 return items.filter(item=>item.category.toLowerCase().includes(target));
}
