import {describe,it} from "node:test";
import assert from "node:assert/strict";
import {calculateTaxInvoice,financialYear,nextInvoiceNumber,taxProfileInput} from "../lib/engines/tax";

describe("GST invoice engine",()=>{
 it("splits intrastate tax equally into CGST and SGST",()=>{
  const r=calculateTaxInvoice({subtotal:1000,taxRate:5,taxInclusive:false,supplierState:"29",placeOfSupplyState:"29",registrationType:"regular"});
  assert.deepEqual([r.taxableValue,r.cgstAmount,r.sgstAmount,r.igstAmount,r.grandTotal],[1000,25,25,0,1050]);
 });
 it("uses IGST for interstate place of supply",()=>{
  const r=calculateTaxInvoice({subtotal:1000,taxRate:5,taxInclusive:false,supplierState:"29",placeOfSupplyState:"27",registrationType:"regular"});
  assert.deepEqual([r.cgstAmount,r.sgstAmount,r.igstAmount,r.grandTotal],[0,0,50,1050]);
 });
 it("extracts GST from inclusive price",()=>{
  const r=calculateTaxInvoice({subtotal:105,taxRate:5,taxInclusive:true,supplierState:"29",placeOfSupplyState:"29",registrationType:"regular"});
  assert.deepEqual([r.taxableValue,r.totalTax,r.grandTotal],[100,5,105]);
 });
 it("does not levy separately configured GST for composition or unregistered profiles",()=>{
  const r=calculateTaxInvoice({subtotal:500,taxRate:0,taxInclusive:false,supplierState:"29",placeOfSupplyState:"29",registrationType:"composition"});
  assert.equal(r.totalTax,0);assert.equal(r.grandTotal,500);
  assert.throws(()=>calculateTaxInvoice({subtotal:500,taxRate:5,taxInclusive:false,supplierState:"29",placeOfSupplyState:"29",registrationType:"composition"}),/cannot collect GST/);
 });
 it("requires GSTIN for regular profile and matches GSTIN state code",()=>{
  const valid={legalName:"FoodOps Kitchen Pvt Ltd",address:"Bengaluru, Karnataka",gstin:"29ABCDE1234F1Z5",stateCode:"29",registrationType:"regular" as const,defaultTaxRate:5,taxInclusive:false};
  assert.equal(taxProfileInput.safeParse(valid).success,true);
  assert.equal(taxProfileInput.safeParse({...valid,gstin:""}).success,false);
  assert.equal(taxProfileInput.safeParse({...valid,stateCode:"27"}).success,false);
 });
 it("creates financial year from April and invoice sequence",()=>{
  assert.equal(financialYear(new Date(2026,2,31)),"2025-26");
  assert.equal(financialYear(new Date(2026,3,1)),"2026-27");
  assert.equal(nextInvoiceNumber(8,"2026-27"),"FO/2026-27/000009");
 });
});
