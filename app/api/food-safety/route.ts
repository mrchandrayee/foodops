import {NextRequest,NextResponse} from "next/server";
import {randomUUID} from "node:crypto";
import {db} from "@/lib/db";
import {getCurrentUser} from "@/lib/auth";
import {safetyLogInput,correctiveActionInput,actionUpdateInput,checklistTemplateInput,checklistRunInput,checklistPassed} from "@/lib/engines/food-safety";
export const runtime="nodejs";
const fail=(message:string,status=400)=>NextResponse.json({error:message},{status});
export async function GET(){
 const user=await getCurrentUser();if(!user)return fail("Authentication required",401);
 const logs=db.prepare("SELECT id,log_type as logType,subject,observed_at as observedAt,reading_value as readingValue,reading_unit as readingUnit,result,notes,recorded_by as recordedBy,created_at as createdAt FROM food_safety_logs WHERE user_id=? ORDER BY observed_at DESC LIMIT 200").all(user.id);
 const actions=db.prepare("SELECT a.id,a.log_id as logId,l.subject,a.action,a.owner,a.due_at as dueAt,a.status,a.resolution,a.closed_at as closedAt FROM food_safety_corrective_actions a JOIN food_safety_logs l ON l.id=a.log_id WHERE a.user_id=? ORDER BY CASE WHEN a.status='closed' THEN 1 ELSE 0 END,a.due_at LIMIT 200").all(user.id);
 const templates=db.prepare("SELECT id,name,frequency,items_json as itemsJson,active FROM food_safety_checklist_templates WHERE user_id=? ORDER BY name").all(user.id).map((x:any)=>({...x,items:JSON.parse(x.itemsJson)}));
 const runs=db.prepare("SELECT id,template_id as templateId,completed_by as completedBy,completed_at as completedAt,answers_json as answersJson,passed,notes FROM food_safety_checklist_runs WHERE user_id=? ORDER BY completed_at DESC LIMIT 100").all(user.id).map((x:any)=>({...x,answers:JSON.parse(x.answersJson)}));
 const today=new Date().toISOString();
 return NextResponse.json({logs,actions,templates,runs,summary:{openActions:actions.filter((x:any)=>x.status!=="closed").length,failedLogs:logs.filter((x:any)=>x.result==="fail").length,overdueActions:actions.filter((x:any)=>x.status!=="closed"&&x.dueAt<today).length}});
}
export async function POST(req:NextRequest){
 const user=await getCurrentUser();if(!user)return fail("Authentication required",401);
 let raw:any;try{raw=await req.json()}catch{return fail("Invalid JSON body");}
 if(raw?.action==="log"){
  const p=safetyLogInput.safeParse(raw.data);if(!p.success)return fail(p.error.issues[0]?.message||"Invalid safety log.");
  const d=p.data,id=randomUUID();
  db.prepare("INSERT INTO food_safety_logs(id,user_id,log_type,subject,observed_at,reading_value,reading_unit,result,notes,recorded_by) VALUES(?,?,?,?,?,?,?,?,?,?)").run(id,user.id,d.logType,d.subject,d.observedAt,d.readingValue??null,d.readingUnit??null,d.result,d.notes??null,d.recordedBy);
  return NextResponse.json({id},{status:201});
 }
 if(raw?.action==="create-corrective-action"){
  const p=correctiveActionInput.safeParse(raw.data);if(!p.success)return fail(p.error.issues[0]?.message||"Invalid corrective action.");
  const d=p.data;if(!db.prepare("SELECT id FROM food_safety_logs WHERE id=? AND user_id=? AND result='fail'").get(d.logId,user.id))return fail("Corrective actions must reference a failed safety log in this workspace.",409);
  const id=randomUUID();db.prepare("INSERT INTO food_safety_corrective_actions(id,user_id,log_id,action,owner,due_at) VALUES(?,?,?,?,?,?)").run(id,user.id,d.logId,d.action,d.owner,d.dueAt);
  return NextResponse.json({id},{status:201});
 }
 if(raw?.action==="update-corrective-action"){
  const p=actionUpdateInput.safeParse(raw.data);if(!p.success)return fail(p.error.issues[0]?.message||"Invalid action update.");
  const d=p.data;const row=db.prepare("SELECT id FROM food_safety_corrective_actions WHERE id=? AND user_id=?").get(d.actionId,user.id);if(!row)return fail("Corrective action not found.",404);
  const result=db.prepare("UPDATE food_safety_corrective_actions SET status=?,resolution=?,closed_at=CASE WHEN ?='closed' THEN CURRENT_TIMESTAMP ELSE NULL END WHERE id=? AND user_id=?").run(d.status,d.status==="closed"?d.resolution:null,d.status,d.actionId,user.id);
  return NextResponse.json({updated:result.changes===1});
 }
 if(raw?.action==="create-template"){
  const p=checklistTemplateInput.safeParse(raw.data);if(!p.success)return fail(p.error.issues[0]?.message||"Invalid checklist template.");
  const d=p.data,id=randomUUID();
  try{db.prepare("INSERT INTO food_safety_checklist_templates(id,user_id,name,frequency,items_json) VALUES(?,?,?,?,?)").run(id,user.id,d.name,d.frequency,JSON.stringify(d.items));return NextResponse.json({id},{status:201});}
  catch{return fail("Checklist name already exists in this workspace.",409);}
 }
 if(raw?.action==="run-checklist"){
  const p=checklistRunInput.safeParse(raw.data);if(!p.success)return fail(p.error.issues[0]?.message||"Invalid checklist run.");
  const d=p.data;
  const template=db.prepare("SELECT items_json as itemsJson FROM food_safety_checklist_templates WHERE id=? AND user_id=? AND active=1").get(d.templateId,user.id) as {itemsJson:string}|undefined;
  if(!template)return fail("Checklist template not found.",404);
  const required=JSON.parse(template.itemsJson) as string[],submitted=d.answers.map(x=>x.item);
  if(required.length!==submitted.length||required.some(x=>!submitted.includes(x))||new Set(submitted).size!==submitted.length)return fail("Checklist answers must cover every template item exactly once.",400);
  const passed=checklistPassed(d.answers),id=randomUUID();
  db.transaction(()=>{
   db.prepare("INSERT INTO food_safety_checklist_runs(id,user_id,template_id,completed_by,completed_at,answers_json,passed,notes) VALUES(?,?,?,?,?,?,?,?)").run(id,user.id,d.templateId,d.completedBy,d.completedAt,JSON.stringify(d.answers),passed?1:0,d.notes??null);
   if(!passed){
    const insert=db.prepare("INSERT INTO food_safety_logs(id,user_id,log_type,subject,observed_at,result,notes,recorded_by) VALUES(?,?,?,?,?,'fail',?,?)");
    for(const answer of d.answers.filter(x=>x.status==="fail"))insert.run(randomUUID(),user.id,"general","Checklist failure: "+answer.item,d.completedAt,answer.notes??d.notes??"Failed checklist item",d.completedBy);
   }
  })();
  return NextResponse.json({id,passed},{status:201});
 }
 return fail("Unknown food safety action.");
}
