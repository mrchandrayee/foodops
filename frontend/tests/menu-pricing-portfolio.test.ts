import {describe,it} from "node:test";
import assert from "node:assert/strict";
import {calculateMenuPricingPortfolio,menuPricingPortfolioSchema} from "../lib/engines/menu-costing";
describe("menu pricing portfolio",()=>{
 it("calculates per-dish suggested price using target food cost and rounds upward",()=>{
  const r=calculateMenuPricingPortfolio({roundingIncrement:1,items:[{name:"Paneer Tikka",category:"Starter",foodCost:85,targetFoodCostPercent:30}]});
  assert.equal(r.items[0].suggestedSellingPrice,284);
  assert.equal(r.items[0].actualFoodCostPercent,29.93);
  assert.equal(r.items[0].status,"At Target");
 });
 it("uses entered menu price to calculate actual food cost and status bands",()=>{
  const r=calculateMenuPricingPortfolio({warningTolerancePercent:5,items:[
   {name:"A",category:"Mains",foodCost:30,targetFoodCostPercent:30,sellingPrice:100},
   {name:"B",category:"Mains",foodCost:35,targetFoodCostPercent:30,sellingPrice:100},
   {name:"C",category:"Mains",foodCost:40,targetFoodCostPercent:30,sellingPrice:100}
  ]});
  assert.deepEqual(r.items.map(x=>x.status),["At Target","Slightly Above Target","Above Target"]);
  assert.equal(r.atOrBelowTarget,1);assert.equal(r.slightlyAboveTarget,1);assert.equal(r.aboveTarget,1);
 });
 it("calculates weighted portfolio food cost from units sold",()=>{
  const r=calculateMenuPricingPortfolio({items:[
   {name:"A",category:"Mains",foodCost:20,targetFoodCostPercent:30,sellingPrice:100,unitsSold:10},
   {name:"B",category:"Mains",foodCost:50,targetFoodCostPercent:30,sellingPrice:100,unitsSold:2}
  ]});
  assert.equal(r.totalFoodCost,300);assert.equal(r.totalSales,1200);assert.equal(r.weightedFoodCostPercent,25);
  assert.equal(r.totalContribution,900);
 });
 it("rejects invalid percentages, negative costs and empty portfolios",()=>{
  assert.equal(menuPricingPortfolioSchema.safeParse({items:[]}).success,false);
  assert.equal(menuPricingPortfolioSchema.safeParse({items:[{name:"A",category:"Mains",foodCost:-1,targetFoodCostPercent:30}]}).success,false);
  assert.equal(menuPricingPortfolioSchema.safeParse({items:[{name:"A",category:"Mains",foodCost:20,targetFoodCostPercent:101}]}).success,false);
 });
});
