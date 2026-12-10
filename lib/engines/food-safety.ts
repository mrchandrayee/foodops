import {z} from "zod";
const dateTime=z.string().datetime({offset:true});
export const safetyLogInput=z.object({
 logType:z.enum(["temperature","cleaning","hygiene","pest_control","water_quality","oil_quality","health_check","general"]),
 subject:z.string().trim().min(2).max(160),observedAt:dateTime,
 readingValue:z.number().finite().optional(),readingUnit:z.string().trim().max(24).optional(),
 result:z.enum(["pass","fail","na"]),notes:z.string().trim().max(1000).optional(),
 recordedBy:z.string().trim().min(2).max(100)
}).strict().superRefine((d,ctx)=>{
 if(d.logType==="temperature"&&d.readingValue===undefined)ctx.addIssue({code:"custom",path:["readingValue"],message:"Temperature logs require a numeric reading."});
 if(d.readingValue!==undefined&&!d.readingUnit)ctx.addIssue({code:"custom",path:["readingUnit"],message:"A unit is required with a numeric reading."});
});
export const correctiveActionInput=z.object({
 logId:z.string().uuid(),action:z.string().trim().min(5).max(1000),
 owner:z.string().trim().min(2).max(100),dueAt:dateTime
}).strict();
export const actionUpdateInput=z.object({
 actionId:z.string().uuid(),status:z.enum(["open","in_progress","closed"]),
 resolution:z.string().trim().min(5).max(1000).optional()
}).strict().superRefine((d,ctx)=>{
 if(d.status==="closed"&&!d.resolution)ctx.addIssue({code:"custom",path:["resolution"],message:"Resolution is required to close a corrective action."});
});
export const checklistTemplateInput=z.object({
 name:z.string().trim().min(3).max(120),frequency:z.enum(["daily","weekly","monthly","per_shift"]),
 items:z.array(z.string().trim().min(2).max(160)).min(1).max(100)
}).strict().superRefine((d,ctx)=>{
 if(new Set(d.items.map(x=>x.toLowerCase())).size!==d.items.length)ctx.addIssue({code:"custom",path:["items"],message:"Checklist items must be unique."});
});
export const checklistRunInput=z.object({
 templateId:z.string().uuid(),completedBy:z.string().trim().min(2).max(100),
 completedAt:dateTime,answers:z.array(z.object({item:z.string().min(2),status:z.enum(["pass","fail","na"]),notes:z.string().max(500).optional()}).strict()).min(1).max(100),
 notes:z.string().trim().max(1000).optional()
}).strict();
export function checklistPassed(answers:Array<{status:"pass"|"fail"|"na"}>){return answers.every(x=>x.status!=="fail");}
