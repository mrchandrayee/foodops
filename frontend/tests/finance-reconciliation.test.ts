import {describe,it} from "node:test";
import assert from "node:assert/strict";
import {cashClosingInput,calculateCashExpected,calculateCashVariance,calculateSalesReconciliation} from "../lib/engines/finance";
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

 it("Daily Cash Register Reconciliation validates denomination totals and physical cash variance",()=>{const r=calculateCashExpected({openingFloat:1000,cashSales:5000,cashIn:0,cashOut:500,cashRefunds:100,bankDeposits:2000,bankWithdrawals:0});assert.equal(r,3400);assert.equal(calculateCashVariance(r,3380),-20)});
 it("Daily Sales Reconciliation matches POS channel totals to verified collections",()=>{const r=calculateSalesReconciliation([{channel:"Dine-in",method:"cash",systemAmount:1000,actualAmount:990},{channel:"Delivery",method:"upi",systemAmount:2000,actualAmount:2000}]);assert.equal(r.systemTotal,3000);assert.equal(r.actualTotal,2990);assert.equal(r.netVariance,-10);assert.equal(r.matchedLines,1);assert.equal(r.shortageLines,1)});
 it("Daily Sales Reconciliation rejects duplicate or negative collection lines",()=>{assert.throws(()=>calculateSalesReconciliation([{channel:"Dine-in",method:"cash",systemAmount:100,actualAmount:100},{channel:"Dine-in",method:"cash",systemAmount:50,actualAmount:50}]),/Duplicate/);assert.throws(()=>calculateSalesReconciliation([{channel:"Dine-in",method:"cash",systemAmount:-1,actualAmount:0}]),/non-negative/)});
 it("Daily Sales Reconciliation supports a new date with no POS collections",()=>{const r=calculateSalesReconciliation([]);assert.equal(r.systemTotal,0);assert.equal(r.actualTotal,0);assert.equal(r.netVariance,0);assert.equal(r.lines.length,0)});

});
