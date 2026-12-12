import {z} from "zod";
const money=z.number().nonnegative();
const pct=z.number().min(0).max(100);
const text=z.string().trim().min(1);
const round=(v:number)=>Math.round((v+Number.EPSILON)*100)/100;
const base=z.object({eventName:text,clientName:text,eventDate:z.string().min(1),outlet:z.string().trim().default("")}).passthrough();
export function runCateringTool(name:string,input:unknown):any{
 switch(name){
 case "Catering Inquiry & Quotation Tracker":{
 const d=z.object({inquiries:z.array(z.object({inquiryId:text,inquiryDate:z.string().min(1),client:text,eventDate:z.string().min(1),eventType:text,guests:z.number().int().positive(),quotationValue:money,status:z.enum(["New","Contacted","Quotation Sent","Follow-up","Won","Lost"]),followUpDate:z.string().optional().default(""),salesOwner:text}).strict()).min(1).max(1000)}).strict().parse(input);
 const rows=d.inquiries,won=rows.filter(x=>x.status==="Won"),lost=rows.filter(x=>x.status==="Lost"),sent=rows.filter(x=>["Quotation Sent","Follow-up","Won","Lost"].includes(x.status)),pending=rows.filter(x=>["New","Contacted","Quotation Sent","Follow-up"].includes(x.status));
 const value=(xs:typeof rows)=>round(xs.reduce((s,x)=>s+x.quotationValue,0));
 return {totalInquiries:rows.length,quotationsSent:sent.length,won:won.length,lost:lost.length,pending:pending.length,conversionRate:sent.length?round(won.length/sent.length*100):0,totalQuotationValue:value(rows),wonValue:value(won),winRateOnInquiries:round(won.length/rows.length*100),pipeline:rows.reduce((a,x)=>(a[x.status]=(a[x.status]||0)+1,a),{} as Record<string,number>),followUpsDue:rows.filter(x=>x.followUpDate&&x.followUpDate<=new Date().toISOString().slice(0,10)&&!["Won","Lost"].includes(x.status)).length};
 }
 case "Bulk Order Costing Calculator":{
 const d=z.object({eventName:text,clientName:text,eventDate:z.string().min(1),outlet:z.string().default(""),guests:z.number().int().positive(),menuItems:z.array(z.object({item:text,description:z.string().default(""),perPlateCost:money}).strict()).min(1).max(200),labour:money,transport:money,otherCharges:money,sellingPricePerPlate:money}).strict().parse(input);
 const foodCost=round(d.menuItems.reduce((s,x)=>s+x.perPlateCost,0)*d.guests),addons=round(d.labour+d.transport+d.otherCharges),totalCost=round(foodCost+addons),sales=round(d.sellingPricePerPlate*d.guests),margin=round(sales-totalCost);
 return {currency:"INR",guests:d.guests,perPlateFoodCost:round(d.menuItems.reduce((s,x)=>s+x.perPlateCost,0)),totalFoodCost:foodCost,labour:d.labour,transport:d.transport,otherCharges:d.otherCharges,totalAddOns:addons,totalCost, sellingPricePerPlate:d.sellingPricePerPlate,totalSellingPrice:sales,totalMargin:margin,marginPercent:sales?round(margin/sales*100):0,foodCostSharePercent:totalCost?round(foodCost/totalCost*100):0,addOnSharePercent:totalCost?round(addons/totalCost*100):0,breakEvenPricePerPlate:round(totalCost/d.guests)};
 }
 case "Event Catering Checklist":{
 const d=z.object({eventName:text,clientName:text,eventDate:z.string().min(1),outlet:z.string().default(""),checkedBy:text,items:z.array(z.object({task:text,category:text,completed:z.boolean(),owner:z.string().default(""),dueDate:z.string().optional().default(""),remarks:z.string().default("")}).strict()).min(1).max(300)}).strict().parse(input);
 const done=d.items.filter(x=>x.completed),open=d.items.filter(x=>!x.completed);
 return {totalTasks:d.items.length,completedTasks:done.length,openTasks:open.length,completionPercent:round(done.length/d.items.length*100),overdueTasks:open.filter(x=>x.dueDate&&x.dueDate<d.eventDate).length,readiness:open.length?"Not ready — actions open":"Checklist complete",openItems:open};
 }
 case "Catering Staff Allocation Planner":{
 const d=base.extend({guests:z.number().int().positive(),staff:z.array(z.object({role:text,required:z.number().int().nonnegative(),assigned:z.number().int().nonnegative(),ratePerPerson:money,shiftHours:z.number().positive()}).strict()).min(1).max(100)}).parse(input);
 const rows=d.staff.map(x=>({...x,shortage:Math.max(0,x.required-x.assigned),surplus:Math.max(0,x.assigned-x.required),labourCost:round(x.assigned*x.ratePerPerson*x.shiftHours)}));
 return {guestCount:d.guests,staffRequired:rows.reduce((s,x)=>s+x.required,0),staffAssigned:rows.reduce((s,x)=>s+x.assigned,0),staffShortage:rows.reduce((s,x)=>s+x.shortage,0),estimatedLabourCost:round(rows.reduce((s,x)=>s+x.labourCost,0)),allocationStatus:rows.some(x=>x.shortage)?"Staff shortage":"Fully staffed",roles:rows};
 }
 case "Catering Equipment Checklist":{
 const d=z.object({eventName:text,eventDate:z.string().min(1),checkedBy:text,equipment:z.array(z.object({item:text,required:z.number().int().positive(),available:z.number().int().nonnegative(),condition:z.enum(["Good","Needs Repair","Damaged","Not Checked"]),loaded:z.boolean(),returned:z.boolean(),remarks:z.string().default("")}).strict()).min(1).max(300)}).strict().parse(input);
 const rows=d.equipment.map(x=>({...x,shortage:Math.max(0,x.required-x.available)}));
 return {lineItems:rows.length,requiredUnits:rows.reduce((s,x)=>s+x.required,0),availableUnits:rows.reduce((s,x)=>s+x.available,0),shortageUnits:rows.reduce((s,x)=>s+x.shortage,0),notLoaded:rows.filter(x=>!x.loaded).length,notReturned:rows.filter(x=>!x.returned).length,damaged:rows.filter(x=>x.condition==="Damaged").length,readiness:rows.some(x=>x.shortage||!x.loaded||x.condition==="Damaged")?"Action required":"Ready",items:rows};
 }
 case "Advance Payment & Booking Tracker":{
 const d=base.extend({bookingReference:text,quotationAmount:money,advanceRequiredPercent:pct,advanceReceived:money,paymentDueDate:z.string().min(1),paymentStatus:z.enum(["Pending","Part Paid","Paid","Refunded"]),paymentMode:z.enum(["Cash","Bank Transfer","UPI","Card","Cheque","Other"]),transactionReference:z.string().default("")}).parse(input);
 const required=round(d.quotationAmount*d.advanceRequiredPercent/100),balance=round(d.quotationAmount-d.advanceReceived);
 if(d.advanceReceived>d.quotationAmount)throw new Error("Advance received cannot exceed quotation amount.");
 return {currency:"INR",bookingValue:d.quotationAmount,requiredAdvance:required,advanceReceived:d.advanceReceived,advanceShortfall:round(Math.max(0,required-d.advanceReceived)),balanceDue:balance,collectionPercent:d.quotationAmount?round(d.advanceReceived/d.quotationAmount*100):0,bookingConfirmed:d.advanceReceived>=required&&d.paymentStatus!=="Refunded",paymentStatus:d.paymentStatus,paymentDueDate:d.paymentDueDate};
 }
 case "Catering Menu Customization Sheet":{
 const d=base.extend({guestCount:z.number().int().positive(),dietaryNotes:z.string().default(""),items:z.array(z.object({course:text,item:text,selected:z.boolean(),unitCost:money,clientPrice:money,dietaryTag:z.string().default("")}).strict()).min(1).max(300)}).parse(input);
 const selected=d.items.filter(x=>x.selected),cost=round(selected.reduce((s,x)=>s+x.unitCost,0)*d.guestCount),price=round(selected.reduce((s,x)=>s+x.clientPrice,0)*d.guestCount);
 return {guestCount:d.guestCount,selectedItems:selected.length,menuCostPerGuest:round(selected.reduce((s,x)=>s+x.unitCost,0)),menuPricePerGuest:round(selected.reduce((s,x)=>s+x.clientPrice,0)),totalEstimatedCost:cost,totalQuotedValue:price,estimatedContribution:round(price-cost),contributionPercent:price?round((price-cost)/price*100):0,dietaryNotes:d.dietaryNotes,selectedMenu:selected};
 }
 case "Post-event Feedback Tracker":{
 const d=base.extend({respondent:text,overallRating:z.number().int().min(1).max(5),foodRating:z.number().int().min(1).max(5),serviceRating:z.number().int().min(1).max(5),timelinessRating:z.number().int().min(1).max(5),valueRating:z.number().int().min(1).max(5),recommendation:z.enum(["Yes","Maybe","No"]),comments:z.string().max(5000).default(""),actionRequired:z.boolean().default(false)}).parse(input);
 const average=round((d.overallRating+d.foodRating+d.serviceRating+d.timelinessRating+d.valueRating)/5);
 return {averageRating:average,outOf:5,overallRating:d.overallRating,npsCategory:d.recommendation==="Yes"?"Promoter":d.recommendation==="Maybe"?"Passive":"Detractor",actionRequired:d.actionRequired||average<=3,feedbackSummary:average>=4?"Positive":average>=3?"Mixed":"Needs attention"};
 }
 case "Catering Profitability Analyzer":{
 const d=base.extend({guestCount:z.number().int().positive(),revenue:money,foodCost:money,labourCost:money,transportCost:money,rentalCost:money,otherCost:money,taxAndFees:money}).parse(input);
 const total=round(d.foodCost+d.labourCost+d.transportCost+d.rentalCost+d.otherCost+d.taxAndFees),profit=round(d.revenue-total);
 return {currency:"INR",revenue:d.revenue,totalCost:total,foodCost:d.foodCost,labourCost:d.labourCost,transportCost:d.transportCost,rentalCost:d.rentalCost,otherCost:d.otherCost,taxAndFees:d.taxAndFees,grossProfit:profit,profitMarginPercent:d.revenue?round(profit/d.revenue*100):0,revenuePerGuest:round(d.revenue/d.guestCount),costPerGuest:round(total/d.guestCount),profitPerGuest:round(profit/d.guestCount),foodCostPercent:d.revenue?round(d.foodCost/d.revenue*100):0,breakEvenRevenue:total,profitable:profit>=0};
 }
 case "Corporate Order Contract Tracker":{
 const d=base.extend({contractNumber:text,company:text,contactPerson:text,orderValue:money,deposit:money,startDate:z.string().min(1),endDate:z.string().min(1),renewalDate:z.string().default(""),status:z.enum(["Draft","Under Review","Active","Completed","On Hold","Terminated"]),paymentTerms:text,scope:z.string().default(""),signed:z.boolean()}).parse(input);
 if(d.endDate<d.startDate)throw new Error("Contract end date must be on or after start date.");
 if(d.deposit>d.orderValue)throw new Error("Deposit cannot exceed contract value.");
 return {currency:"INR",contractNumber:d.contractNumber,company:d.company,orderValue:d.orderValue,deposit:d.deposit,balanceValue:round(d.orderValue-d.deposit),depositPercent:d.orderValue?round(d.deposit/d.orderValue*100):0,contractDurationDays:Math.ceil((Date.parse(d.endDate)-Date.parse(d.startDate))/86400000)+1,status:d.status,signed:d.signed,renewalDate:d.renewalDate,contractHealth:d.status==="Active"&&d.signed?"Active & signed":"Review required"};
 }
 default:throw new Error("No verified catering workflow exists for this tool.");
 }
}
