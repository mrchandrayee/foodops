import {describe,it} from "node:test";
import assert from "node:assert/strict";
import {cashClosingInput,calculateCashExpected,calculateCashVariance} from "../lib/engines/finance";
describe("daily cash register reconciliation",()=>{
 it("calculates expected drawer after sales refunds vouchers and bank deposits",()=>{
  assert.equal(calculateCashExpected({openingFloat:15000,cashSales:18400,cashIn:500,cashOut:850,cashRefunds:200,bankDeposits:5000,bankWithdrawals:0}),27850);
 });
 it("calculates shortage and overage with actual minus expected sign",()=>{
  assert.equal(calculateCashVariance(1000,960),-40);
  assert.equal(calculateCashVariance(1000,1025),25);
 });
 it("accepts denomination counts only when they equal actual cash",()=>{
  const p=cashClosingInput.safeParse({businessDate:"2026-12-11",openingFloat:1000,actualCash:1270,closedBy:"Manager",cashCounts:[{denomination:500,count:2},{denomination:200,count:1},{denomination:50,count:1},{denomination:20,count:1}]});
  assert.equal(p.success,true);
 });
 it("rejects mismatched denomination totals and duplicate denominations",()=>{
  const base={businessDate:"2026-12-11",openingFloat:1000,actualCash:1000,closedBy:"Manager"};
  assert.equal(cashClosingInput.safeParse({...base,cashCounts:[{denomination:500,count:1}]}).success,false);
  assert.equal(cashClosingInput.safeParse({...base,cashCounts:[{denomination:500,count:1},{denomination:500,count:1}]}).success,false);
 });
});
