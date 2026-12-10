import {describe,it} from "node:test";
import assert from "node:assert/strict";
import {actionUpdateInput,checklistPassed,checklistRunInput,checklistTemplateInput,correctiveActionInput,safetyLogInput} from "../lib/engines/food-safety";
const id="00000000-0000-4000-8000-000000000001",date="2026-12-11T10:00:00.000Z";
describe("food safety workflow validation",()=>{
 it("requires a numeric value and unit for temperature observations",()=>{
  assert.equal(safetyLogInput.safeParse({logType:"temperature",subject:"Chiller",observedAt:date,result:"pass",recordedBy:"Manager"}).success,false);
  assert.equal(safetyLogInput.safeParse({logType:"temperature",subject:"Chiller",observedAt:date,readingValue:4,readingUnit:"°C",result:"pass",recordedBy:"Manager"}).success,true);
 });
 it("requires an owner, due date and a failed source log for corrective action",()=>{
  assert.equal(correctiveActionInput.safeParse({logId:id,action:"Move food to backup chiller",owner:"Shift lead",dueAt:date}).success,true);
  assert.equal(correctiveActionInput.safeParse({logId:id,action:"Fix",owner:"",dueAt:date}).success,false);
 });
 it("requires evidence before closing a corrective action",()=>{
  assert.equal(actionUpdateInput.safeParse({actionId:id,status:"closed"}).success,false);
  assert.equal(actionUpdateInput.safeParse({actionId:id,status:"closed",resolution:"Temperature rechecked and verified"}).success,true);
 });
 it("requires unique checklist items and full exact answers",()=>{
  assert.equal(checklistTemplateInput.safeParse({name:"Opening checks",frequency:"daily",items:["Clean surfaces","Check chiller"]}).success,true);
  assert.equal(checklistTemplateInput.safeParse({name:"Opening checks",frequency:"daily",items:["Clean surfaces","clean surfaces"]}).success,false);
  assert.equal(checklistRunInput.safeParse({templateId:id,completedBy:"Manager",completedAt:date,answers:[{item:"Clean surfaces",status:"pass"}]}).success,true);
 });
 it("fails checklist if any required item fails",()=>{
  assert.equal(checklistPassed([{status:"pass"},{status:"na"}]),true);
  assert.equal(checklistPassed([{status:"pass"},{status:"fail"}]),false);
 });
});
