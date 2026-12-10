import {describe,it} from "node:test";
import assert from "node:assert/strict";
import {applyInventoryMovement,inventoryValuation,stockMovementInput} from "../lib/engines/inventory";

describe("Inventory ledger engine",()=>{
 it("uses moving weighted average on receipts",()=>{
  const d=stockMovementInput.parse({itemId:"00000000-0000-4000-8000-000000000001",type:"receipt",quantity:10,unitCost:20});
  const r=applyInventoryMovement(10,10,d);
  assert.equal(r.nextQty,20);assert.equal(r.nextAverageCost,15);assert.equal(r.movementValue,200);
 });
 it("blocks stock issue beyond available quantity",()=>{
  const d=stockMovementInput.parse({itemId:"00000000-0000-4000-8000-000000000001",type:"issue",quantity:5});
  assert.throws(()=>applyInventoryMovement(4,25,d),/Insufficient stock/);
 });
 it("keeps weighted average cost when stock is issued",()=>{
  const d=stockMovementInput.parse({itemId:"00000000-0000-4000-8000-000000000001",type:"waste",quantity:2});
  const r=applyInventoryMovement(8,12.5,d);
  assert.equal(r.nextQty,6);assert.equal(r.nextAverageCost,12.5);assert.equal(r.movementValue,25);
 });
 it("treats a physical count adjustment as the new on-hand quantity",()=>{
  const d=stockMovementInput.parse({itemId:"00000000-0000-4000-8000-000000000001",type:"adjustment",quantity:7,unitCost:30});
  const r=applyInventoryMovement(9,25,d);
  assert.equal(r.nextQty,7);assert.equal(r.nextAverageCost,30);assert.equal(r.movementValue,-60);
 });
 it("values on-hand inventory using weighted average",()=>{
  assert.deepEqual(inventoryValuation(12,8.25),{quantity:12,averageCost:8.25,stockValue:99});
 });
});
