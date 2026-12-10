import {describe,it} from "node:test";
import assert from "node:assert/strict";
import {calculateCashExpected,calculateCashVariance,cashClosingInput,cashbookInput,expenseInput} from "../lib/engines/finance";
describe("restaurant finance engine",()=>{
 it("validates positive expenses and known payment methods",()=>{
  const base={expenseDate:"2026-12-11",category:"Rent",description:"December kitchen rent",amount:12000,paymentMethod:"bank"};
  assert.equal(expenseInput.safeParse(base).success,true);
  assert.equal(expenseInput.safeParse({...base,amount:0}).success,false);
  assert.equal(expenseInput.safeParse({...base,paymentMethod:"crypto"}).success,false);
 });
 it("validates cashbook transaction type and positive amount",()=>{
  const base={entryDate:"2026-12-11",entryType:"cash_out",amount:250,category:"Petty cash",description:"Vegetable market purchase"};
  assert.equal(cashbookInput.safeParse(base).success,true);
  assert.equal(cashbookInput.safeParse({...base,amount:-1}).success,false);
 });
 it("calculates cash expected from float, sales and movements",()=>{
  assert.equal(calculateCashExpected({openingFloat:2000,cashSales:8500,cashIn:300,cashOut:500,cashRefunds:200,bankDeposits:4000,bankWithdrawals:1000}),7100);
 });
 it("calculates signed cash variance: shortage negative, overage positive",()=>{
  assert.equal(calculateCashVariance(1000,950),-50);
  assert.equal(calculateCashVariance(1000,1050),50);
 });
 it("validates daily close values and operator",()=>{
  const base={businessDate:"2026-12-11",openingFloat:1000,actualCash:950,closedBy:"Shift manager"};
  assert.equal(cashClosingInput.safeParse(base).success,true);
  assert.equal(cashClosingInput.safeParse({...base,actualCash:-1}).success,false);
 });
});
