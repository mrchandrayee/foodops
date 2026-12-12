import {describe,it} from "node:test";
import assert from "node:assert/strict";
import {runBeverageTool} from "../lib/engines/beverage";
describe("Beverage & Bar operations",()=>{
 it("calculates mocktail recipe cost and suggested menu price",()=>{const r=runBeverageTool("Mocktail/Beverage Costing Sheet",{drinkName:"Mango Cooler",sellingPrice:180,ingredients:[{name:"Mango",quantity:0.2,unitCost:300},{name:"Soda",quantity:0.15,unitCost:40}],garnishCost:4,iceCost:2,packagingCost:0,labourCost:3,targetCostPercent:25});assert.equal(r.totalDrinkCost,71);assert.equal(r.suggestedPrice,284)});
 it("reconciles bar cash against opening float and cash sales",()=>{const r=runBeverageTool("Bar Sales Reconciliation Sheet",{date:"2026-12-12",outlet:"Main",cash:10000,card:8000,upi:12000,aggregator:0,comps:500,voids:200,openingFloat:2000,actualCash:12000});assert.equal(r.cashVariance,0);assert.equal(r.netSales,29300)});
 it("calculates happy-hour contribution after supplier funding",()=>{const r=runBeverageTool("Happy Hour/Time-based Offer Planner",{date:"2026-12-12",outlet:"Main",drinkName:"Mocktail",regularPrice:200,offerPrice:150,unitsSold:100,unitCost:70,discountFunding:"Supplier",supplierFunding:20});assert.equal(r.totalContribution,10000);assert.equal(r.discountPercent,25)});
 it("flags stock variance against theoretical bar inventory",()=>{const r=runBeverageTool("Bar Inventory Tracker",{date:"2026-12-12",outlet:"Main",brand:"Whisky",category:"Spirits",openingMl:1000,purchasedMl:500,pouredMl:900,closingMl:550,bottleCost:1});assert.equal(r.varianceMl,-50);assert.equal(r.status,"Investigate variance")});
});
