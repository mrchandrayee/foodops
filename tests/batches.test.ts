import {describe,it} from "node:test";
import assert from "node:assert/strict";
import {allocateFefo} from "../lib/engines/batches";

describe("FEFO inventory allocation",()=>{
 const batches=[
  {id:"late",batchCode:"L",expiryDate:"2027-04-30",receivedDate:"2026-12-01",remainingQuantity:4,unitCost:30},
  {id:"early",batchCode:"E",expiryDate:"2027-01-10",receivedDate:"2026-12-05",remainingQuantity:3,unitCost:25},
  {id:"expired",batchCode:"X",expiryDate:"2026-12-01",receivedDate:"2026-11-01",remainingQuantity:5,unitCost:20},
 ];
 it("uses the earliest valid expiry first and splits across batches",()=>{
  assert.deepEqual(allocateFefo(5,batches,0,10,"2026-12-11"),[
   {batchId:"early",batchCode:"E",expiryDate:"2027-01-10",quantity:3,unitCost:25},
   {batchId:"late",batchCode:"L",expiryDate:"2027-04-30",quantity:2,unitCost:30},
  ]);
 });
 it("does not issue expired batch stock",()=>{
  assert.throws(()=>allocateFefo(1,[batches[2]],0,20,"2026-12-11"),/non-expired/);
 });
 it("uses legacy unbatched stock only after eligible tracked batches",()=>{
  assert.deepEqual(allocateFefo(5,[batches[1]],3,20,"2026-12-11"),[
   {batchId:"early",batchCode:"E",expiryDate:"2027-01-10",quantity:3,unitCost:25},
   {batchId:null,batchCode:null,expiryDate:null,quantity:2,unitCost:20},
  ]);
 });
 it("rejects a request above available unexpired stock",()=>{
  assert.throws(()=>allocateFefo(8,[batches[1]],1,20,"2026-12-11"),/non-expired/);
 });
});
