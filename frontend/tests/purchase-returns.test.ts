import {describe,it} from "node:test";
import assert from "node:assert/strict";
import {purchaseReturnInput,calculatePurchaseReturnTotal} from "../lib/engines/procurement";
describe("Purchase Return / Rejection workflow",()=>{
 it("validates return references, reasons, quantities and batch metadata",()=>{const id="00000000-0000-4000-8000-000000000001";const r=purchaseReturnInput.safeParse({supplierId:id,returnNumber:"RET-001",returnDate:"2026-12-12",reason:"Damaged",lines:[{itemId:id,quantity:4,batchCode:"B-01"}]});assert.equal(r.success,true)});
 it("rejects zero and negative returned quantities",()=>{const id="00000000-0000-4000-8000-000000000001";const r=purchaseReturnInput.safeParse({supplierId:id,returnNumber:"RET-001",returnDate:"2026-12-12",reason:"Damaged",lines:[{itemId:id,quantity:0}]});assert.equal(r.success,false)});
 it("calculates expected vendor credit from returned quantities and valuation",()=>{assert.equal(calculatePurchaseReturnTotal([{quantity:4,unitCost:125},{quantity:2.5,unitCost:80}]),700)});
});
