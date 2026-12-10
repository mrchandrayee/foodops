import {describe,it} from "node:test";
import assert from "node:assert/strict";
import {aggregateRecipeDepletion,calculateOrderLines,menuItemInput,paymentInput,posOrderInput,recipeInput,refundInput,voidOrderInput} from "../lib/engines/pos";

describe("POS and recipe engine",()=>{
 it("validates menu master data",()=>{
  assert.equal(menuItemInput.parse({sku:"BUR-01",name:"Veg Burger",price:99}).price,99);
  assert.throws(()=>menuItemInput.parse({sku:"",name:"X",price:-1}));
 });
 it("rejects duplicate ingredients in a recipe",()=>{
  assert.throws(()=>recipeInput.parse({menuItemId:"00000000-0000-4000-8000-000000000001",yieldQuantity:1,lines:[
   {itemId:"00000000-0000-4000-8000-000000000002",quantity:10},
   {itemId:"00000000-0000-4000-8000-000000000002",quantity:5}
  ]}));
 });
 it("calculates POS order line totals from the server menu price",()=>{
  const order=posOrderInput.parse({orderNumber:"T-100",lines:[{menuItemId:"00000000-0000-4000-8000-000000000001",quantity:2}]});
  assert.equal(calculateOrderLines(order.lines,[{id:order.lines[0].menuItemId,name:"Burger",price:125}])[0].lineTotal,250);
 });
 it("aggregates recipe consumption across sold quantities and yields",()=>{
  const depletion=aggregateRecipeDepletion([
   {menuItemId:"burger",quantity:2},{menuItemId:"burger",quantity:1}
  ],[
   {menuItemId:"burger",yieldQuantity:1,itemId:"chicken",quantity:0.15},
   {menuItemId:"burger",yieldQuantity:1,itemId:"bun",quantity:1}
  ]);
  assert.deepEqual(depletion,[{itemId:"chicken",quantity:0.45},{itemId:"bun",quantity:3}]);
 });
 it("rejects a sold menu item without a recipe",()=>{
  assert.throws(()=>aggregateRecipeDepletion([{menuItemId:"tea",quantity:1}],[]),/no active recipe/);
 });
 it("validates payment tender and positive amount",()=>{
  assert.equal(paymentInput.safeParse({orderId:"00000000-0000-4000-8000-000000000001",amount:50,method:"upi"}).success,true);
  assert.equal(paymentInput.safeParse({orderId:"00000000-0000-4000-8000-000000000001",amount:0,method:"cash"}).success,false);
  assert.equal(paymentInput.safeParse({orderId:"00000000-0000-4000-8000-000000000001",amount:10,method:"crypto"}).success,false);
 });
 it("validates partial refund amount method and reason",()=>{
  const orderId="00000000-0000-4000-8000-000000000001";
  assert.equal(refundInput.safeParse({orderId,amount:50,method:"upi",reason:"Order item returned"}).success,true);
  assert.equal(refundInput.safeParse({orderId,amount:0,method:"cash",reason:"Order item returned"}).success,false);
  assert.equal(refundInput.safeParse({orderId,amount:50,method:"crypto",reason:"Order item returned"}).success,false);
  assert.equal(refundInput.safeParse({orderId,amount:50,method:"cash",reason:"x"}).success,false);
 });
 it("requires a reason for an order void",()=>{
  assert.equal(voidOrderInput.safeParse({orderId:"00000000-0000-4000-8000-000000000001",reason:"Customer changed mind"}).success,true);
  assert.equal(voidOrderInput.safeParse({orderId:"00000000-0000-4000-8000-000000000001",reason:"x"}).success,false);
 });
 it("deducts every ingredient in a multi-line recipe",()=>{
  const depletion=aggregateRecipeDepletion([{menuItemId:"meal",quantity:2}],[ 
   {menuItemId:"meal",yieldQuantity:1,itemId:"rice",quantity:0.2},
   {menuItemId:"meal",yieldQuantity:1,itemId:"dal",quantity:0.1},
   {menuItemId:"meal",yieldQuantity:1,itemId:"oil",quantity:0.02}
  ]);
  assert.deepEqual(depletion,[{itemId:"rice",quantity:0.4},{itemId:"dal",quantity:0.2},{itemId:"oil",quantity:0.04}]);
 });
});
