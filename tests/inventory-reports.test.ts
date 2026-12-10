import {describe,it} from "node:test";
import assert from "node:assert/strict";
import {calculateConsumption,calculateFifoValuation,calculateReorderPlan,calculateStockAging,calculateStockVariance,classifyInventoryABC} from "../lib/engines/inventory-reports";
describe("restaurant inventory reports",()=>{
 it("calculates reorder point, available stock cover and net suggested order",()=>{
  const r=calculateReorderPlan({averageDailyUsage:8,leadTimeDays:3,safetyStock:10,currentStock:20,openPurchaseQuantity:4});
  assert.equal(r.reorderPoint,34);assert.equal(r.suggestedOrderQuantity,10);assert.equal(r.stockCoverDays,2.5);
 });
 it("caps reorder quantity at max stock",()=>{
  const r=calculateReorderPlan({averageDailyUsage:10,leadTimeDays:4,safetyStock:10,currentStock:5,maximumStock:35});
  assert.equal(r.suggestedOrderQuantity,30);
 });
 it("values remaining stock by FIFO receipt layers",()=>{
  const r=calculateFifoValuation([{id:"a",receivedDate:"2026-01-01",receivedQuantity:10,remainingQuantity:5,unitCost:20},{id:"b",receivedDate:"2026-01-02",receivedQuantity:10,remainingQuantity:10,unitCost:30}]);
  assert.equal(r.quantity,15);assert.equal(r.stockValue,400);assert.equal(r.fifoUnitCost,26.6667);
 });
 it("calculates signed physical variance and value",()=>{
  const r=calculateStockVariance(100,94,25,2);
  assert.equal(r.variance,-6);assert.equal(r.varianceValue,-150);assert.equal(r.status,"Investigate");
 });
 it("classifies inventory by cumulative stock value contribution",()=>{
  const r=classifyInventoryABC([{id:"a",name:"Chicken",quantity:10,unitCost:100},{id:"b",name:"Oil",quantity:10,unitCost:10},{id:"c",name:"Salt",quantity:10,unitCost:1}]);
  assert.equal(r[0].class,"A");assert.equal(r[0].name,"Chicken");assert.equal(r[2].class,"C");
 });
 it("assigns stock age bands and rejects future receipts",()=>{
  const r=calculateStockAging([{id:"x",receivedDate:"2026-12-01",receivedQuantity:10,remainingQuantity:4,unitCost:5}],"2026-12-11");
  assert.equal(r[0].ageDays,10);assert.equal(r[0].ageBand,"8–30 days");
  assert.throws(()=>calculateStockAging([{id:"x",receivedDate:"2026-12-12",receivedQuantity:1,remainingQuantity:1,unitCost:5}],"2026-12-11"),/future/);
 });
 it("separates issued consumption from logged wastage",()=>{
  const r=calculateConsumption([{type:"issue",quantity:8,unitCost:10},{type:"waste",quantity:2,unitCost:10},{type:"receipt",quantity:5,unitCost:9}]);
  assert.equal(r.totalConsumed,10);assert.equal(r.totalConsumptionValue,100);assert.equal(r.wasteValue,20);
 });
});
