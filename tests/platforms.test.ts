import {describe,it} from "node:test";
import assert from "node:assert/strict";
import {platformOrderInput,payoutBatchInput,calculatePlatformPayout} from "../lib/engines/platforms";
describe("aggregator platform economics",()=>{
 it("calculates commission plus GST and net payout from separately entered deductions",()=>{
  const r=calculatePlatformPayout({grossOrderValue:10000,restaurantDiscount:0,commissionRate:15,commissionGstRate:18,paymentFee:200,otherFees:0,adDeduction:0,refundDeduction:0,tds:0,tcs:0});
  assert.equal(r.commission,1500);assert.equal(r.commissionGst,270);assert.equal(r.expectedPayout,8030);
 });
 it("does not treat platform-funded discount as restaurant deduction in calculation",()=>{
  const r=calculatePlatformPayout({grossOrderValue:1000,restaurantDiscount:100,commissionRate:20,commissionGstRate:18,paymentFee:0,otherFees:0,adDeduction:0,refundDeduction:0,tds:0,tcs:0});
  assert.equal(r.commissionBase,900);assert.equal(r.expectedPayout,788);
 });
 it("rejects duplicate-free order input when discounts exceed gross value",()=>{
  const r=platformOrderInput.safeParse({orderDate:"2026-12-11",platform:"Swiggy",externalOrderId:"S-1",grossOrderValue:100,restaurantDiscount:101,commissionRate:20});
  assert.equal(r.success,false);
 });
 it("requires settlement date when actual payout is supplied",()=>{
  const r=platformOrderInput.safeParse({orderDate:"2026-12-11",platform:"Zomato",externalOrderId:"Z-1",grossOrderValue:100,commissionRate:20,actualPayout:75});
  assert.equal(r.success,false);
 });
 it("rejects reversed payout periods",()=>{
  const r=payoutBatchInput.safeParse({platform:"Zomato",periodStart:"2026-12-12",periodEnd:"2026-12-10",grossSales:1000,expectedPayout:700,actualPayout:690});
  assert.equal(r.success,false);
 });
});
