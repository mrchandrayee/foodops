import {NextRequest,NextResponse} from "next/server";
import {randomUUID} from "node:crypto";
import {db} from "@/lib/db";
import "@/lib/customer-db";
import {getCurrentUser,canAccessArea} from "@/lib/auth";
import {customerProfileInput,calculateLoyaltyBalance} from "@/lib/engines/customer";
export const runtime="nodejs";
const fail=(error:string,status=400)=>NextResponse.json({error},{status});
const num=(v:unknown)=>Number.isFinite(Number(v))?Number(v):0;
const str=(v:unknown)=>String(v??"").trim();
const isoDate=(v:unknown)=>/^\d{4}-\d{2}-\d{2}/.test(str(v));
export async function GET(){
 const user=await getCurrentUser();if(!user)return fail("Authentication required",401);
 if(!canAccessArea(user,"customers",false))return NextResponse.json({error:"Your workspace role does not have read access to customers."},{status:403});
 const uid=user.id;
 const customers=db.prepare("SELECT c.*,COALESCE(v.visits,0) totalVisits,COALESCE(v.spend,0) totalSpend,v.lastVisit,COALESCE(l.points,0) loyaltyPoints FROM crm_customers c LEFT JOIN (SELECT customer_id,COUNT(*) visits,SUM(order_value) spend,MAX(visit_date) lastVisit FROM crm_visits WHERE user_id=? AND outlet_id=? GROUP BY customer_id) v ON v.customer_id=c.id LEFT JOIN (SELECT customer_id,SUM(points_delta) points FROM crm_loyalty_ledger WHERE user_id=? AND outlet_id=? GROUP BY customer_id) l ON l.customer_id=c.id WHERE c.user_id=? AND c.outlet_id=? ORDER BY c.created_at DESC").all(uid,user.outletId,uid,user.outletId,uid,user.outletId);
 const visits=db.prepare("SELECT v.*,c.full_name customerName FROM crm_visits v JOIN crm_customers c ON c.id=v.customer_id AND c.user_id=v.user_id AND c.outlet_id=v.outlet_id WHERE v.user_id=? AND v.outlet_id=? ORDER BY v.visit_date DESC LIMIT 500").all(uid,user.outletId);
 const feedback=db.prepare("SELECT f.*,c.full_name customerName FROM crm_feedback f LEFT JOIN crm_customers c ON c.id=f.customer_id AND c.user_id=f.user_id AND c.outlet_id=f.outlet_id WHERE f.user_id=? AND f.outlet_id=? ORDER BY f.feedback_date DESC LIMIT 500").all(uid,user.outletId);
 const complaints=db.prepare("SELECT x.*,c.full_name customerName FROM crm_complaints x LEFT JOIN crm_customers c ON c.id=x.customer_id AND c.user_id=x.user_id AND c.outlet_id=x.outlet_id WHERE x.user_id=? AND x.outlet_id=? ORDER BY x.logged_at DESC LIMIT 500").all(uid,user.outletId);
 const offers=db.prepare("SELECT o.*,c.full_name customerName FROM crm_offers o JOIN crm_customers c ON c.id=o.customer_id AND c.user_id=o.user_id AND c.outlet_id=o.outlet_id WHERE o.user_id=? AND o.outlet_id=? ORDER BY o.sent_at DESC LIMIT 500").all(uid,user.outletId);
 const loyalty=db.prepare("SELECT l.*,c.full_name customerName FROM crm_loyalty_ledger l JOIN crm_customers c ON c.id=l.customer_id AND c.user_id=l.user_id AND c.outlet_id=l.outlet_id WHERE l.user_id=? AND l.outlet_id=? ORDER BY l.created_at DESC LIMIT 500").all(uid,user.outletId);
 const spend=db.prepare("SELECT * FROM crm_marketing_spend WHERE user_id=? AND outlet_id=? ORDER BY period DESC").all(uid,user.outletId);
 const totalSpend=(customers as any[]).reduce((s,c)=>s+Number(c.totalSpend||0),0);
 const avgRating=(feedback as any[]).length?(feedback as any[]).reduce((s,f)=>s+f.rating,0)/(feedback as any[]).length:0;
 const npsRows=(feedback as any[]).filter(f=>f.nps_score!==null);
 const promoters=npsRows.filter(f=>f.nps_score>=9).length, detractors=npsRows.filter(f=>f.nps_score<=6).length;
 const totalMarketing=(spend as any[]).reduce((s,x)=>s+x.spend,0),newCustomers=(spend as any[]).reduce((s,x)=>s+x.new_customers,0);
 const visitsByMonth=db.prepare("SELECT substr(visit_date,1,7) month,COUNT(*) visits,SUM(order_value) revenue FROM crm_visits WHERE user_id=? AND outlet_id=? GROUP BY substr(visit_date,1,7) ORDER BY month DESC LIMIT 12").all(uid,user.outletId);
 return NextResponse.json({customers,visits,feedback,complaints,offers,loyalty,spend,visitsByMonth,summary:{totalCustomers:(customers as any[]).length,totalVisits:(visits as any[]).length,totalSpend,averageRating:Number(avgRating.toFixed(2)),loyaltyMembers:(customers as any[]).filter(c=>c.loyaltyPoints>0).length,repeatCustomers:(customers as any[]).filter(c=>c.totalVisits>1).length,repeatRate:(customers as any[]).length?((customers as any[]).filter(c=>c.totalVisits>1).length/(customers as any[]).length)*100:0,openComplaints:(complaints as any[]).filter(c=>c.status==="open"||c.status==="in_progress").length,nps:npsRows.length?Math.round((promoters-detractors)/npsRows.length*100):0,cac:newCustomers?totalMarketing/newCustomers:0,clv:(customers as any[]).length?totalSpend/(customers as any[]).length:0}});
}
export async function POST(req:NextRequest){
 const user=await getCurrentUser();if(!user)return fail("Authentication required",401);
 if(!canAccessArea(user,"customers",true))return NextResponse.json({error:"Your workspace role does not have write access to customers."},{status:403});
 let body:any;try{body=await req.json()}catch{return fail("Invalid JSON body")}
 const a=str(body.action),d=body.data||{},uid=user.id,id=randomUUID();
 try{
  if(a==="customer"){
   const profile=customerProfileInput.safeParse({fullName:str(d.fullName),phone:str(d.phone),email:str(d.email),birthday:str(d.birthday),anniversary:str(d.anniversary),preferredChannel:str(d.preferredChannel)||"dine-in",dietaryPreferences:str(d.dietaryPreferences),notes:str(d.notes)});if(!profile.success)return fail(profile.error.issues[0]?.message||"Enter valid customer details");const name=profile.data.fullName,phone=profile.data.phone;
   const count=(db.prepare("SELECT COUNT(*) n FROM crm_customers WHERE user_id=? AND outlet_id=?").get(uid,user.outletId) as any).n+1;
   const code=str(d.customerCode)||"CUST-"+String(count).padStart(4,"0");
   db.prepare("INSERT INTO crm_customers(id,user_id,outlet_id,customer_code,full_name,phone,email,birthday,anniversary,preferred_channel,dietary_preferences,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)").run(id,uid,user.outletId,code,name,phone,str(d.email)||null,str(d.birthday)||null,str(d.anniversary)||null,str(d.preferredChannel)||"dine-in",str(d.dietaryPreferences)||null,str(d.notes)||null);
   return NextResponse.json({id,customerCode:code},{status:201});
  }
  if(a==="visit"){
   const customerId=str(d.customerId);if(!db.prepare("SELECT id FROM crm_customers WHERE id=? AND user_id=? AND outlet_id=?").get(customerId,uid,user.outletId))return fail("Select a valid customer");
   if(!isoDate(d.visitDate)||num(d.orderValue)<0||num(d.discount)<0)return fail("Enter a valid visit date and non-negative order values");
   db.prepare("INSERT INTO crm_visits(id,user_id,outlet_id,customer_id,visit_date,channel,order_reference,order_value,discount,rating,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?)").run(id,uid,user.outletId,customerId,str(d.visitDate),str(d.channel)||"dine-in",str(d.orderReference)||null,num(d.orderValue),num(d.discount),d.rating===""||d.rating==null?null:num(d.rating),str(d.notes)||null);
   return NextResponse.json({id},{status:201});
  }
  if(a==="feedback"){
   const rating=num(d.rating),nps=d.npsScore===""||d.npsScore==null?null:num(d.npsScore);if(d.customerId&&!db.prepare("SELECT id FROM crm_customers WHERE id=? AND user_id=? AND outlet_id=?").get(str(d.customerId),uid,user.outletId))return fail("Select a valid customer");if(rating<1||rating>5||!str(d.comment))return fail("Feedback requires a comment and 1–5 rating");if(nps!==null&&(nps<0||nps>10))return fail("NPS score must be 0–10");
   db.prepare("INSERT INTO crm_feedback(id,user_id,outlet_id,customer_id,feedback_date,source,rating,nps_score,comment,owner) VALUES(?,?,?,?,?,?,?,?,?,?)").run(id,uid,user.outletId,str(d.customerId)||null,isoDate(d.feedbackDate)?str(d.feedbackDate):new Date().toISOString().slice(0,10),str(d.source)||"In-store",rating,nps,str(d.comment),str(d.owner)||null);
   return NextResponse.json({id},{status:201});
  }
  if(a==="complaint"){
   if(d.customerId&&!db.prepare("SELECT id FROM crm_customers WHERE id=? AND user_id=? AND outlet_id=?").get(str(d.customerId),uid,user.outletId))return fail("Select a valid customer");if(str(d.description).length<5||!str(d.owner)||!isoDate(d.dueDate))return fail("Complaint description, owner and due date are required");
   db.prepare("INSERT INTO crm_complaints(id,user_id,outlet_id,customer_id,logged_at,category,severity,description,owner,due_date) VALUES(?,?,?,?,?,?,?,?,?,?)").run(id,uid,user.outletId,str(d.customerId)||null,isoDate(d.loggedAt)?str(d.loggedAt):new Date().toISOString().slice(0,10),str(d.category)||"Service",str(d.severity)||"medium",str(d.description),str(d.owner),str(d.dueDate));
   return NextResponse.json({id},{status:201});
  }
  if(a==="loyalty"){
   const customerId=str(d.customerId),points=Math.trunc(num(d.pointsDelta));if(!db.prepare("SELECT id FROM crm_customers WHERE id=? AND user_id=? AND outlet_id=?").get(customerId,uid,user.outletId)||!points||!str(d.reason))return fail("Choose a customer and enter non-zero points with a reason");
   const balance=(db.prepare("SELECT COALESCE(SUM(points_delta),0) n FROM crm_loyalty_ledger WHERE user_id=? AND outlet_id=? AND customer_id=?").get(uid,user.outletId,customerId) as any).n;try{calculateLoyaltyBalance(Number(balance),[{pointsDelta:points,reason:str(d.reason)}])}catch{return fail("Points redemption exceeds the available balance")}
   db.prepare("INSERT INTO crm_loyalty_ledger(id,user_id,outlet_id,customer_id,points_delta,reason,reference) VALUES(?,?,?,?,?,?,?)").run(id,uid,user.outletId,customerId,points,str(d.reason),str(d.reference)||null);return NextResponse.json({id},{status:201});
  }
  if(a==="offer"){
   const customerId=str(d.customerId);if(!db.prepare("SELECT id FROM crm_customers WHERE id=? AND user_id=? AND outlet_id=?").get(customerId,uid,user.outletId)||!str(d.offerCode))return fail("Choose a customer and enter an offer code");
   db.prepare("INSERT INTO crm_offers(id,user_id,outlet_id,customer_id,offer_type,offer_code,offer_value,sent_at,status,notes) VALUES(?,?,?,?,?,?,?,?,?,?)").run(id,uid,user.outletId,customerId,str(d.offerType)||"birthday",str(d.offerCode),num(d.offerValue),isoDate(d.sentAt)?str(d.sentAt):new Date().toISOString().slice(0,10),str(d.status)||"sent",str(d.notes)||null);return NextResponse.json({id},{status:201});
  }
  if(a==="marketing-spend"){
   const period=str(d.period),channel=str(d.channel);if(!/^\d{4}-\d{2}$/.test(period)||!channel||num(d.spend)<0||num(d.newCustomers)<0)return fail("Enter period, channel, spend and acquired customers");
   db.prepare("INSERT INTO crm_marketing_spend(id,user_id,outlet_id,period,channel,spend,new_customers) VALUES(?,?,?,?,?,?,?)").run(id,uid,user.outletId,period,channel,num(d.spend),Math.trunc(num(d.newCustomers)));return NextResponse.json({id},{status:201});
  }
  return fail("Unknown customer CRM action");
 }catch(e:any){if(String(e?.message||"").includes("UNIQUE"))return fail("Customer code or phone already exists in this workspace",409);return fail("Could not save CRM record",500)}
}
export async function PATCH(req:NextRequest){
 const user=await getCurrentUser();if(!user)return fail("Authentication required",401);
 if(!canAccessArea(user,"customers",true))return NextResponse.json({error:"Your workspace role does not have write access to customers."},{status:403});
 let b:any;try{b=await req.json()}catch{return fail("Invalid JSON body")}
 const id=str(b.id),status=str(b.status),uid=user.id;
 if(b.type==="complaint"){
  if(!["open","in_progress","resolved","closed"].includes(status))return fail("Invalid complaint status");
  const result=db.prepare("UPDATE crm_complaints SET status=?,resolution=?,resolved_at=CASE WHEN ? IN ('resolved','closed') THEN CURRENT_TIMESTAMP ELSE NULL END WHERE id=? AND user_id=? AND outlet_id=?").run(status,str(b.resolution)||null,status,id,uid,user.outletId);
  return result.changes?NextResponse.json({ok:true}):fail("Complaint not found",404);
 }
 if(b.type==="feedback"){
  if(!["open","in_progress","closed"].includes(status))return fail("Invalid feedback status");
  const result=db.prepare("UPDATE crm_feedback SET status=?,action_taken=?,owner=?,response_text=?,resolved_at=CASE WHEN ?='closed' THEN CURRENT_TIMESTAMP ELSE NULL END WHERE id=? AND user_id=? AND outlet_id=?").run(status,str(b.actionTaken)||null,str(b.owner)||null,str(b.responseText)||null,status,id,uid,user.outletId);
  return result.changes?NextResponse.json({ok:true}):fail("Feedback not found",404);
 }
 if(b.type==="offer"){
  if(!["draft","sent","redeemed","expired"].includes(status))return fail("Invalid offer status");
  const result=db.prepare("UPDATE crm_offers SET status=?,redeemed_at=CASE WHEN ?='redeemed' THEN CURRENT_TIMESTAMP ELSE redeemed_at END WHERE id=? AND user_id=? AND outlet_id=?").run(status,status,id,uid,user.outletId);
  return result.changes?NextResponse.json({ok:true}):fail("Offer not found",404);
 }
 return fail("Unknown update type");
}
