import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
 calculateRecipeCost,
 calculateMenuPricing,
 calculateContribution,
 calculateFoodCostTracker,
 runSupportedTool,
} from "../lib/engines/menu-costing";

describe("FoodOps menu costing engines", () => {
 it("calculates ingredient costs with unit conversion and wastage", () => {
  const result = calculateRecipeCost({
   ingredients: [
    {name:"Paneer",quantity:250,unit:"g",purchaseQuantity:1,purchaseUnit:"kg",purchaseCost:320,wastagePercent:0},
    {name:"Butter",quantity:50,unit:"g",purchaseQuantity:1,purchaseUnit:"kg",purchaseCost:520,wastagePercent:0},
    {name:"Cream",quantity:100,unit:"ml",purchaseQuantity:1,purchaseUnit:"l",purchaseCost:120,wastagePercent:0},
    {name:"Spices",quantity:20,unit:"g",purchaseQuantity:100,purchaseUnit:"g",purchaseCost:100,wastagePercent:0},
   ],
   batchYield:2,packagingPerPortion:4,laborPerBatch:10,overheadPerBatch:0,
   targetFoodCostPercent:30,sellingPricePerPortion:230,
  });
  assert.equal(result.ingredientCost,138);
  assert.equal(result.batchCost,156);
  assert.equal(result.costPerPortion,78);
  assert.equal(result.suggestedSellingPrice,260);
  assert.equal(result.actualFoodCostPercent,33.91);
 });

 it("rejects incompatible ingredient units", () => {
  assert.throws(() => calculateRecipeCost({
   ingredients:[{name:"Milk",quantity:100,unit:"ml",purchaseQuantity:1,purchaseUnit:"kg",purchaseCost:60}],
   batchYield:1,targetFoodCostPercent:30,
  }),/Unit mismatch/);
 });

 it("calculates target menu price and actual food cost", () => {
  const result = calculateMenuPricing({costPerPortion:72,targetFoodCostPercent:30,roundingIncrement:5,sellingPrice:250});
  assert.equal(result.suggestedSellingPrice,240);
  assert.equal(result.actualFoodCostPercent,28.8);
  assert.equal(result.contributionPerPortion,178);
 });

 it("calculates contribution and break-even units", () => {
  const result = calculateContribution({
   sellingPrice:250,ingredientCost:72,packagingCost:8,
   platformCommissionPercent:20,paymentFeePercent:2,
   otherVariableCost:5,fixedCostsPerMonth:30000,expectedMonthlyUnits:1000,
  });
  assert.equal(result.variableCostPerUnit,140);
  assert.equal(result.contributionPerUnit,110);
  assert.equal(result.breakEvenUnitsPerMonth,273);
  assert.equal(result.expectedMonthlyContribution,110000);
 });

 it("calculates theoretical food consumption from inventory movement", () => {
  const result = calculateFoodCostTracker({
   openingInventory:25000,purchases:80000,closingInventory:20000,
   netFoodSales:250000,periodStart:"2026-12-01",periodEnd:"2026-12-31",
  });
  assert.equal(result.foodConsumed,85000);
  assert.equal(result.foodCostPercent,34);
  assert.equal(result.grossProfitBeforeOtherCosts,165000);
 });

 it("does not silently pretend an unsupported tool is implemented", () => {
  assert.throws(() => runSupportedTool("Uncatalogued Example Tool",{}),/does not have a verified calculation workflow/);
 });
});
