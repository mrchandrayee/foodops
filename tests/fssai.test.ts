import {describe,it} from "node:test";
import assert from "node:assert/strict";
import {fssaiLicenseInput,fssaiDocumentInput,fssaiLicenseStatus,FSSAI_APPLICATION_DOCUMENTS} from "../lib/engines/fssai";
describe("FSSAI licence and application engine",()=>{
 it("accepts perpetual licence without an expiry date",()=>{const r=fssaiLicenseInput.safeParse({businessName:"ABC Foods",siteName:"Indiranagar Kitchen",location:"Bengaluru, Karnataka",licenseType:"state",licenseNumber:"12345678901234",validityMode:"perpetual",status:"active"});assert.equal(r.success,true)});
 it("requires expiry date for fixed validity",()=>{const r=fssaiLicenseInput.safeParse({businessName:"ABC Foods",siteName:"Main Kitchen",location:"Bengaluru",licenseType:"central",licenseNumber:"FSSAI1234",validityMode:"fixed"});assert.equal(r.success,false)});
 it("rejects expiry date on perpetual validity",()=>{const r=fssaiLicenseInput.safeParse({businessName:"ABC Foods",siteName:"Main Kitchen",location:"Bengaluru",licenseType:"central",licenseNumber:"FSSAI1234",validityMode:"perpetual",expiryDate:"2027-01-01"});assert.equal(r.success,false)});
 it("classifies fixed licence expiry windows",()=>{assert.equal(fssaiLicenseStatus({status:"active",validityMode:"fixed",expiryDate:"2026-12-10"},"2026-12-11"),"expired");assert.equal(fssaiLicenseStatus({status:"active",validityMode:"fixed",expiryDate:"2026-12-30"},"2026-12-11"),"expiring_soon");assert.equal(fssaiLicenseStatus({status:"active",validityMode:"perpetual"},"2026-12-11"),"valid")});
 it("contains all checklist rows shown in the supplied sample",()=>{assert.equal(FSSAI_APPLICATION_DOCUMENTS.length,11);assert.ok(FSSAI_APPLICATION_DOCUMENTS.includes("Food Safety Management System plan"))});
 it("validates document evidence against a licence id",()=>{const r=fssaiDocumentInput.safeParse({licenseId:"b6c90d5d-0e1b-43a6-9a11-65d8a8a5f0cb",documentType:"GST certificate",status:"received",required:true});assert.equal(r.success,true)});
});
