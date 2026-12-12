import {z} from "zod";
const text=z.string().trim().min(1).max(240),money=z.number().finite().nonnegative(),round=(n:number)=>Math.round((n+Number.EPSILON)*100)/100;
const validDate=z.string().date();
export const customerProfileInput=z.object({fullName:z.string().trim().min(2).max(160),phone:z.string().trim().min(7).max(24),email:z.string().email().optional().or(z.literal("")),birthday:validDate.optional().or(z.literal("")),anniversary:validDate.optional().or(z.literal("")),preferredChannel:z.enum(["dine-in","takeaway","delivery","online"]),dietaryPreferences:z.string().max(500).default(""),notes:z.string().max(1000).default("")}).strict();
export function calculateCustomerFeedback(rows:Array<{rating:number;npsScore?:number|null}>){
 if(rows.some(x=>!Number.isInteger(x.rating)||x.rating<1||x.rating>5))throw new Error("Feedback rating must be between 1 and 5.");
 const distribution=[5,4,3,2,1].map(rating=>({rating,count:rows.filter(x=>x.rating===rating).length}));
 const rated=rows.length,validNps=rows.filter(x=>x.npsScore!==null&&x.npsScore!==undefined);
 const promoters=validNps.filter(x=>x.npsScore!>=9).length,detractors=validNps.filter(x=>x.npsScore!<=6).length;
 return {feedbackCount:rated,averageRating:rated?round(rows.reduce((s,x)=>s+x.rating,0)/rated):null,distribution,npsResponses:validNps.length,promoters,detractors,passives:validNps.length-promoters-detractors,nps:validNps.length?round((promoters-detractors)/validNps.length*100):null};
}
export function selectReviewResponseTemplate(rating:number,category:"general"|"food_quality"|"service"="general"){
 if(!Number.isInteger(rating)||rating<1||rating>5)throw new Error("Review rating must be between 1 and 5.");
 if(rating<=2&&category==="food_quality")return {title:"Food quality complaint",body:"We’re sorry about the food quality concern. We have shared this with our kitchen lead for immediate review. Please share your order reference and contact details so our team can follow up."};
 if(rating<=2)return {title:"Negative review",body:"We’re sorry your experience did not meet expectations. This is not the standard we aim to deliver. Please contact our manager with your visit details so we can investigate and make this right."};
 if(rating===3)return {title:"Neutral review",body:"Thank you for your honest feedback. We’re reviewing your suggestions with our team so we can make your next visit better."};
 return {title:"Positive review",body:"Thank you for dining with us and taking the time to share your experience. We’re delighted you enjoyed your visit and look forward to welcoming you again."};
}
export function calculateLoyaltyBalance(openingPoints:number,transactions:Array<{pointsDelta:number;reason:string}>){
 if(!Number.isInteger(openingPoints)||openingPoints<0)throw new Error("Opening loyalty points must be a non-negative integer.");
 let balance=openingPoints;const rows=transactions.map(x=>{if(!Number.isInteger(x.pointsDelta)||!x.reason.trim())throw new Error("Loyalty transactions require an integer point amount and reason.");balance+=x.pointsDelta;if(balance<0)throw new Error("Loyalty redemption exceeds available points.");return {...x,balanceAfter:balance};});
 return {openingPoints,transactions:rows,pointsEarned:rows.filter(x=>x.pointsDelta>0).reduce((s,x)=>s+x.pointsDelta,0),pointsRedeemed:Math.abs(rows.filter(x=>x.pointsDelta<0).reduce((s,x)=>s+x.pointsDelta,0)),closingBalance:balance};
}
export function calculateRepeatCustomerRate(customers:Array<{totalVisits:number}>){
 const total=customers.length,repeat=customers.filter(x=>x.totalVisits>1).length;
 return {totalCustomers:total,repeatCustomers:repeat,oneTimeOrNewCustomers:total-repeat,repeatRatePercent:total?round(repeat/total*100):0};
}
export function calculateCustomerLifetimeValue(customers:Array<{totalSpend:number;totalVisits:number}>){
 const valid=customers.filter(x=>Number.isFinite(x.totalSpend)&&x.totalSpend>=0&&Number.isFinite(x.totalVisits)&&x.totalVisits>=0);
 const spend=valid.reduce((s,x)=>s+x.totalSpend,0),visits=valid.reduce((s,x)=>s+x.totalVisits,0);
 return {customers:valid.length,totalHistoricalSpend:round(spend),observedRevenuePerCustomer:valid.length?round(spend/valid.length):0,averageVisitsPerCustomer:valid.length?round(visits/valid.length):0,averageSpendPerVisit:visits?round(spend/visits):0,method:"Historical observed spend; not a predictive lifetime-profit model."};
}
export function segmentCustomers<T extends {totalSpend:number;totalVisits:number;lastVisit:string|null}>(customers:T[],asOfDate:string,thresholds={vipSpend:5000,frequentVisits:4,atRiskDays:45}){
 const asOf=Date.parse(asOfDate+"T00:00:00Z");
 if(!Number.isFinite(asOf))throw new Error("Invalid segmentation date.");
 const days=(date:string)=>Math.floor((asOf-Date.parse(date+"T00:00:00Z"))/86400000);
 return {vip:customers.filter(c=>c.totalSpend>=thresholds.vipSpend),frequent:customers.filter(c=>c.totalVisits>=thresholds.frequentVisits),atRisk:customers.filter(c=>c.totalVisits>0&&c.lastVisit!==null&&days(c.lastVisit)>thresholds.atRiskDays),new:customers.filter(c=>c.totalVisits<=1)};
}
export function calculateComplaintMetrics(complaints:Array<{loggedAt:string;dueDate:string;status:string;resolvedAt?:string|null;severity?:string}>,asOfDate:string){
 const asOf=Date.parse(asOfDate+"T00:00:00Z");if(!Number.isFinite(asOf))throw new Error("Invalid complaint report date.");
 const open=complaints.filter(x=>!["resolved","closed"].includes(x.status.toLowerCase()));
 const overdue=open.filter(x=>Date.parse(x.dueDate+"T00:00:00Z")<asOf);
 const resolved=complaints.filter(x=>x.resolvedAt);
 const resolutionDays=resolved.map(x=>(Date.parse(x.resolvedAt!+"T00:00:00Z")-Date.parse(x.loggedAt+"T00:00:00Z"))/86400000);
 return {totalComplaints:complaints.length,openComplaints:open.length,overdueComplaints:overdue.length,criticalOpen:open.filter(x=>x.severity?.toLowerCase()==="critical").length,averageResolutionDays:resolutionDays.length?round(resolutionDays.reduce((s,x)=>s+x,0)/resolutionDays.length):null,overdueCases:overdue};
}
export function calculateOccasionOffers(customers:Array<{id:string;full_name:string;birthday:string|null;anniversary:string|null}>,asOfDate:string,windowDays=30){
 const base=new Date(asOfDate+"T00:00:00Z");if(!Number.isFinite(base.getTime())||!Number.isInteger(windowDays)||windowDays<0||windowDays>365)throw new Error("Invalid offer horizon.");
 const daysUntil=(date:string)=>{const [y,m,d]=date.split("-").map(Number);let next=new Date(Date.UTC(base.getUTCFullYear(),m-1,d));if(next<base)next=new Date(Date.UTC(base.getUTCFullYear()+1,m-1,d));return Math.floor((next.getTime()-base.getTime())/86400000);};
 return customers.flatMap(c=>[...(c.birthday?[{customerId:c.id,customerName:c.full_name,occasion:"birthday",date:c.birthday,daysUntil:daysUntil(c.birthday)}]:[]),...(c.anniversary?[{customerId:c.id,customerName:c.full_name,occasion:"anniversary",date:c.anniversary,daysUntil:daysUntil(c.anniversary)}]:[])]).filter(x=>x.daysUntil<=windowDays).sort((a,b)=>a.daysUntil-b.daysUntil);
}
export function buildFeedbackSurveyTemplate(){return ["Overall experience (1–5)","Likelihood to recommend (0–10)","Food quality","Staff service","Cleanliness","Suggested improvement","Permission to follow up"];}
export function buildNegativeReviewQueue(feedback:Array<{id:string;rating:number;status:string;feedbackDate:string;owner?:string|null}>,asOfDate:string,slaDays=2){
 const asOf=Date.parse(asOfDate+"T00:00:00Z");if(!Number.isFinite(asOf)||!Number.isInteger(slaDays)||slaDays<0)throw new Error("Invalid negative-review SLA.");
 return feedback.filter(x=>x.rating<=2&&x.status.toLowerCase()!=="closed").map(x=>({...x,ageDays:Math.max(0,Math.floor((asOf-Date.parse(x.feedbackDate+"T00:00:00Z"))/86400000)),overdue:Math.floor((asOf-Date.parse(x.feedbackDate+"T00:00:00Z"))/86400000)>slaDays,actionOwner:x.owner||"Unassigned"})).sort((a,b)=>b.ageDays-a.ageDays);
}
export function calculateCustomerAcquisitionCost(rows:Array<{spend:number;newCustomers:number;channel:string;period:string}>){
 if(rows.some(x=>![x.spend,x.newCustomers].every(Number.isFinite)||x.spend<0||!Number.isInteger(x.newCustomers)||x.newCustomers<0))throw new Error("Acquisition spend and customer counts must be non-negative; customers must be whole numbers.");
 const spend=rows.reduce((s,x)=>s+x.spend,0),newCustomers=rows.reduce((s,x)=>s+x.newCustomers,0);
 const byChannel=[...new Set(rows.map(x=>x.channel))].map(channel=>{const group=rows.filter(x=>x.channel===channel),cost=group.reduce((s,x)=>s+x.spend,0),customers=group.reduce((s,x)=>s+x.newCustomers,0);return {channel,spend:round(cost),newCustomers:customers,cac:customers?round(cost/customers):null};});
 return {totalSpend:round(spend),newCustomers,blendedCac:newCustomers?round(spend/newCustomers):null,byChannel};
}
