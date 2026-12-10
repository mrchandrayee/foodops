import {describe,it} from "node:test";
import assert from "node:assert/strict";
import {calculateCompetitorPricing,calculatePortionControl,calculateMenuMatrix,calculatePopularity,calculateSeasonal,calculateReengineering,compareSubstitution,scaleStandardRecipe,rankMenuItems,projectDishLaunch} from "../lib/engines/menu-engineering";
describe("menu engineering calculators",()=>{
 it("prices above competitor median when required to protect target food cost",()=>{
  const r=calculateCompetitorPricing({unitCost:80,targetFoodCostPercent:30,competitorPrices:[180,200,220],roundingIncrement:5});
  assert.equal(r.targetPrice,270);assert.equal(r.competitorMedian,200);assert.equal(r.recommendedPrice,270);
 });
 it("portion control validates compatible units and available batch",()=>{
  const r=calculatePortionControl({batchIngredientQuantity:2,batchUnit:"kg",batchYield:20,portionCount:10,portionSize:150,portionUnit:"g",batchCost:1000});
  assert.equal(r.requiredQuantity,1500);assert.equal(r.remainingQuantity,500);assert.equal(r.costPerPortion,75);
  assert.throws(()=>calculatePortionControl({batchIngredientQuantity:1,batchUnit:"kg",batchYield:1,portionCount:1,portionSize:1,portionUnit:"l",batchCost:10}),/same dimension/);
 });
 it("classifies menu items by category average popularity and contribution",()=>{
  const r=calculateMenuMatrix({items:[{name:"Star",sellingPrice:200,unitCost:50,unitsSold:100},{name:"Plowhorse",sellingPrice:100,unitCost:30,unitsSold:100},{name:"Puzzle",sellingPrice:250,unitCost:50,unitsSold:10},{name:"Dog",sellingPrice:80,unitCost:40,unitsSold:10}]});
  assert.deepEqual(r.items.map(x=>x.category),["Star","Plowhorse","Puzzle","Dog"]);
 });
 it("tracks popularity by units per available day and sales mix",()=>{
  const r=calculatePopularity({items:[{name:"Dosa",unitsSold:90,availableDays:30,netSales:9000},{name:"Idli",unitsSold:30,availableDays:30,netSales:1500}]});
  assert.equal(r.items[0].unitsPerDay,3);assert.equal(r.items[0].salesMixPercent,75);
 });
 it("projects seasonal demand and incremental contribution",()=>{
  const r=calculateSeasonal({name:"Mango lassi",currentUnitsPerDay:10,expectedDemandChangePercent:50,unitContribution:30,days:20,extraSeasonalCost:1000});
  assert.equal(r.projectedUnits,300);assert.equal(r.incrementalContribution,2000);
 });
 it("produces actionable menu reengineering recommendations",()=>{
  const r=calculateReengineering({items:[{name:"Dosa",sellingPrice:100,unitCost:20,unitsSold:100},{name:"Pulao",sellingPrice:200,unitCost:40,unitsSold:10}],targetFoodCostPercent:30});
  assert.equal(r.actions.length,2);assert.ok(r.actions.every(x=>x.recommendation.length>0));
 });
 it("compares ingredient substitution savings with quality guardrail",()=>{
  const r=compareSubstitution({originalCostPerPortion:40,substituteCostPerPortion:32,qualityScoreOriginal:4,qualityScoreSubstitute:3.8,unitsPerMonth:500,changeoverCost:500});
  assert.equal(r.monthlyNetSaving,3500);assert.equal(r.recommended,true);
 });
 it("scales standard recipes by target portions",()=>{
  const r=scaleStandardRecipe({recipeName:"Rice",batchYield:10,targetPortions:25,ingredients:[{name:"Rice",batchQuantity:2,unit:"kg"}]});
  assert.equal(r.ingredients[0].scaledQuantity,5);
 });
 it("ranks items by total contribution, not revenue alone",()=>{
  const r=rankMenuItems({items:[{name:"A",sellingPrice:100,unitCost:50,unitsSold:100},{name:"B",sellingPrice:200,unitCost:150,unitsSold:20}]});
  assert.equal(r[0].name,"A");assert.equal(r[0].totalContribution,5000);
 });
 it("projects launch contribution and break-even",()=>{
  const r=projectDishLaunch({name:"Wrap",recipeCost:50,packagingCost:10,otherVariableCost:5,sellingPrice:150,launchCost:9000,dailyUnits:10,sellingDays:30});
  assert.equal(r.unitContribution,85);assert.equal(r.breakEvenUnits,106);assert.equal(r.launchProfit,16500);
 });
});
