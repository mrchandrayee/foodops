import {describe,it} from "node:test";
import assert from "node:assert/strict";
import {platformOrderInput,payoutBatchInput,calculatePlatformPayout} from "../lib/engines/platforms";
describe("aggregator platform economics",()=>{
 it("calculates commission plus GST and net payout from separately entered deductions",()=>{
  const r=calculatePlatformPayout({grossOrderValue:10000,restaurantDiscount:0,commissionRate:15,commissionGstRate:18,paymentFee:200,otherFees:0,adDeduction:0,refundDeduction:0,tds:0,tcs:0});
  assert.equal(r.commission,1500);assert.equal(r.commissionGst,270);assert.equal(r.expectedPayout,8030);
 });
 it("does not deduct a platform-funded discount from the restaurant payout",()=>{
  const r=calculatePlatformPayout({grossOrderValue:1000,restaurantDiscount:0,commissionRate:20,commissionGstRate:18,paymentFee:0,otherFees:0,adDeduction:0,refundDeduction:0,tds:0,tcs:0});
  assert.equal(r.commissionBase,1000);assert.equal(r.expectedPayout,764);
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


import {
 calculateDeliveryPerformance,calculateOrderAcceptance,calculateCancellation,
 calculatePlatformRatings,calculatePlatformAdsRoi,calculateDiscountImpact,
 calculatePeakHourAnalysis,calculateOrderAccuracy
} from "../lib/engines/platforms";

describe("platform operational analytics",()=>{
 it("calculates on-time delivery, delay and median delay from order-level durations",()=>{
  const r=calculateDeliveryPerformance({orders:[
   {orderId:"1",promisedMinutes:30,actualMinutes:28},
   {orderId:"2",promisedMinutes:30,actualMinutes:42},
   {orderId:"3",promisedMinutes:40,actualMinutes:45}
  ]});
  assert.equal(r.onTimeRatePercent,33.33);
  assert.equal(r.averageDelayMinutes,5);
  assert.equal(r.worstDelayMinutes,12);
 });
 it("rejects order response totals that exceed offered orders",()=>{
  assert.throws(()=>calculateOrderAcceptance({offeredOrders:5,acceptedOrders:4,rejectedOrders:2}),/Accepted plus rejected/);
 });
 it("requires cancellation reasons to reconcile to cancelled orders",()=>{
  assert.throws(()=>calculateCancellation({totalOrders:100,cancelledOrders:10,restaurantCancelled:4,customerCancelled:4,platformCancelled:1}),/add up exactly/);
 });
 it("calculates review average and response rate from individual reviews",()=>{
  const r=calculatePlatformRatings({reviews:[
   {reviewId:"a",stars:5,replied:true},{reviewId:"b",stars:3,replied:false},{reviewId:"c",stars:1,replied:true}
  ]});
  assert.equal(r.averageRating,3);
  assert.equal(r.responseRatePercent,66.67);
  assert.equal(r.oneAndTwoStarReviews,1);
 });
 it("calculates ad ROAS and contribution after spend",()=>{
  const r=calculatePlatformAdsRoi({adSpend:1000,attributedSales:8000,contributionMarginPercent:25,attributedOrders:20});
  assert.equal(r.roas,8);
  assert.equal(r.netContributionAfterAds,1000);
  assert.equal(r.costPerAttributedOrder,50);
 });
 it("compares offer-period contribution without pretending it proves causation",()=>{
  const r=calculateDiscountImpact({baselineOrders:100,baselineAverageOrderValue:300,discountedOrders:120,discountedAverageOrderValue:260,contributionMarginPercent:30,discountFunding:"restaurant"});
  assert.equal(r.baselineSales,30000);
  assert.equal(r.offerPeriodSales,31200);
  assert.match(r.warning,/not causal attribution/);
 });
 it("ranks peak hours without double-counting duplicate hours",()=>{
  const r=calculatePeakHourAnalysis({hours:[{hour:10,orders:5,revenue:1000},{hour:12,orders:9,revenue:1800}]});
  assert.equal(r.peakHourByOrders,12);
  assert.equal(r.peakHourByRevenue,12);
  assert.throws(()=>calculatePeakHourAnalysis({hours:[{hour:10,orders:5,revenue:100},{hour:10,orders:2,revenue:50}]}),/once/);
 });
 it("calculates audited order accuracy and rejects impossible error counts",()=>{
  const r=calculateOrderAccuracy({auditedOrders:100,accurateOrders:94,missingItems:3,wrongItems:2,packagingErrors:1});
  assert.equal(r.accuracyPercent,94);
  assert.equal(r.errorRatePercent,6);
  assert.throws(()=>calculateOrderAccuracy({auditedOrders:10,accurateOrders:11}),/Accurate orders cannot exceed/);
  assert.equal(calculateOrderAccuracy({auditedOrders:10,accurateOrders:8,missingItems:3,wrongItems:3}).errorRatePercent,20);
 });
});
