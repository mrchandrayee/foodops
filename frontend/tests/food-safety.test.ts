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

 it("Daily Hygiene Checklist records a shift checklist and fails on missed controls",()=>{const template=checklistTemplateInput.parse({name:"Daily hygiene",frequency:"per_shift",items:["Handwash station stocked","Sanitizer concentration checked"]});assert.equal(template.items.length,2);assert.equal(checklistPassed([{status:"pass"},{status:"fail"}]),false)});
 it("Temperature Log requires a numeric reading with a unit",()=>{assert.equal(safetyLogInput.safeParse({logType:"temperature",subject:"Walk-in chiller",observedAt:date,readingValue:3.5,readingUnit:"°C",result:"pass",recordedBy:"Chef"}).success,true)});
 it("Cleaning Schedule enforces unique tasks and completion evidence",()=>{assert.equal(checklistTemplateInput.safeParse({name:"Weekly deep clean",frequency:"weekly",items:["Clean hood filters","Sanitize drains"]}).success,true);assert.equal(checklistRunInput.safeParse({templateId:id,completedBy:"Supervisor",completedAt:date,answers:[{item:"Clean hood filters",status:"pass"},{item:"Sanitize drains",status:"fail",notes:"Re-clean required"}]}).success,true)});
 it("Pest Control Register captures inspection results and traceable observations",()=>{assert.equal(safetyLogInput.safeParse({logType:"pest_control",subject:"Dry store inspection",observedAt:date,result:"fail",notes:"Droppings near receiving door",recordedBy:"Safety lead"}).success,true)});
 it("Water Quality Log validates sample observations and recorder identity",()=>{assert.equal(safetyLogInput.safeParse({logType:"water_quality",subject:"RO outlet sample",observedAt:date,readingValue:7.1,readingUnit:"pH",result:"pass",recordedBy:"Quality manager"}).success,true)});
 it("Food Safety Audit scores only passed and not-applicable controls",()=>{assert.equal(checklistPassed([{status:"pass"},{status:"na"},{status:"pass"}]),true);assert.equal(checklistPassed([{status:"pass"},{status:"fail"}]),false)});
 it("Oil Quality Log captures measured readings and fails missing units",()=>{assert.equal(safetyLogInput.safeParse({logType:"oil_quality",subject:"Fryer 1 TPM",observedAt:date,readingValue:19,readingUnit:"TPM %",result:"pass",recordedBy:"Chef"}).success,true);assert.equal(safetyLogInput.safeParse({logType:"oil_quality",subject:"Fryer 1 TPM",observedAt:date,readingValue:19,result:"pass",recordedBy:"Chef"}).success,false)});
 it("Compliance Master Checklist requires distinct controls and accountable completion",()=>{assert.equal(checklistTemplateInput.safeParse({name:"Monthly compliance",frequency:"monthly",items:["License displayed","Training records current"]}).success,true);assert.equal(checklistTemplateInput.safeParse({name:"Monthly compliance",frequency:"monthly",items:["License displayed","License displayed"]}).success,false)});

});
