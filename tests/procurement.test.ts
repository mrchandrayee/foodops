import {describe,it} from "node:test";
import assert from "node:assert/strict";
import {calculatePurchaseOrderTotal,purchaseOrderInput,supplierInput,goodsReceiptInput} from "../lib/engines/procurement";
describe("Procurement domain validation",()=>{
 it("calculates PO totals from ordered quantity and unit price",()=>assert.equal(calculatePurchaseOrderTotal([{quantity:4,unitCost:12.5},{quantity:2,unitCost:40}]),130));
 it("rejects expected delivery before order date",()=>assert.equal(purchaseOrderInput.safeParse({poNumber:"PO-1",supplierId:"00000000-0000-4000-8000-000000000001",orderDate:"2026-12-10",expectedDate:"2026-12-09",lines:[{itemId:"00000000-0000-4000-8000-000000000002",quantity:1,unitCost:10}]}).success,false));
 it("requires a valid supplier name and code",()=>assert.equal(supplierInput.safeParse({code:"",name:"A"}).success,false));
 it("rejects zero received quantity",()=>assert.equal(goodsReceiptInput.safeParse({grnNumber:"GRN-1",poId:"00000000-0000-4000-8000-000000000001",receivedDate:"2026-12-10",lines:[{poLineId:"00000000-0000-4000-8000-000000000002",quantity:0}]}).success,false));
 it("rejects a batch already expired on the goods receipt date",()=>assert.equal(goodsReceiptInput.safeParse({grnNumber:"GRN-2",poId:"00000000-0000-4000-8000-000000000001",receivedDate:"2026-12-10",lines:[{poLineId:"00000000-0000-4000-8000-000000000002",quantity:1,expiryDate:"2026-12-09"}]}).success,false));
});
