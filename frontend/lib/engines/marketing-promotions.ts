import {z} from "zod";
const n=z.number().nonnegative().max(1_000_000_000),s=z.string().max(5000).default("");
const record=z.object({title:s,date:s,endDate:s,platform:s,postType:s,caption:s,hashtags:s,campaign:s,status:z.string().max(40).default("Draft"),designStatus:z.string().max(40).default("Not Started"),budget:n,spend:n,revenue:n,discount:n,reach:n,engagement:n,leads:n,conversions:n,audience:s,audienceSize:n,location:s,partner:s,quantity:n,unitCost:n,competitor:s,item:s,ourPrice:n,competitorPrice:n,strengths:s,weaknesses:s,opportunities:s,threats:s,owner:s,notes:s}).passthrough();
const round=(v:number)=>Math.round((v+Number.EPSILON)*100)/100;
const rate=(a:number,b:number)=>b?round(a/b*100):null;
const roi=(revenue:number,cost:number)=>cost?round((revenue-cost)/cost*100):null;
const split=(v:string)=>v.split(/[\n;,]+/).map(x=>x.trim()).filter(Boolean);
export function runMarketingTool(name:string,input:unknown):any{
 const d=record.parse(input),cost=d.spend+d.discount;
 if(d.endDate&&d.date&&d.endDate<d.date)throw new Error("Campaign end date cannot precede start date.");
 switch(name){
  case "Social Media Content Calendar":{
   const missing=[...(!d.title?["Activity title"]:[]),...(!d.caption?["Caption / content brief"]:[]),...(!d.owner?["Content owner"]:[]),...(d.designStatus!=="Approved"?["Creative approval"]:[])];
   return {date:d.date,platform:d.platform,status:d.status,creativeReadinessPercent:round((4-missing.length)/4*100),publishReady:missing.length===0&&d.status==="Scheduled",missingRequirements:missing,planningNote:"Scheduled status is a plan; mark Published only after confirming the post is live."};
  }
  case "Instagram/Facebook Post Planner":{
   return {platform:d.platform,postType:d.postType,reach:d.reach,engagements:d.engagement,engagementRatePercent:rate(d.engagement,d.reach),leads:d.leads,conversions:d.conversions,conversionRateFromReachPercent:rate(d.conversions,d.reach),costPerEngagement:d.spend&&d.engagement?round(d.spend/d.engagement):null,creativeApproved:d.designStatus==="Approved",publishStatus:d.status};
  }
  case "Promotion & Discount ROI Tracker":
  case "Festival/Seasonal Campaign Planner":
  case "Combo Offer Performance Tracker":
  case "Happy Hour/Time-based Offer Planner":{
   const totalCost=cost,netCampaignContribution=d.revenue-totalCost;
   return {campaign:d.campaign||d.title,periodStart:d.date,periodEnd:d.endDate,budget:d.budget,actualSpend:d.spend,discountCost:d.discount,totalCampaignCost:round(totalCost),budgetVariance:round(d.budget-d.spend),budgetUtilizationPercent:rate(d.spend,d.budget),attributedRevenue:d.revenue,roas:d.spend?round(d.revenue/d.spend):null,roiPercent:roi(d.revenue,totalCost),netCampaignContribution:round(netCampaignContribution),leads:d.leads,orders:d.conversions,conversionRatePercent:rate(d.conversions,d.leads||d.reach),warning:"ROI is only as reliable as the attribution method and incremental revenue entered; do not treat gross revenue as profit."};
  }
  case "Influencer Collaboration Tracker":{
   const totalCost=cost;
   return {creator:d.partner,campaign:d.campaign,reach:d.reach,engagements:d.engagement,engagementRatePercent:rate(d.engagement,d.reach),attributedOrders:d.conversions,costPerEngagement:d.engagement?round(totalCost/d.engagement):null,costPerAcquisition:d.conversions?round(totalCost/d.conversions):null,attributedRevenue:d.revenue,revenueToCostMultiple:totalCost?round(d.revenue/totalCost):null,roiPercent:roi(d.revenue,totalCost),deliverableStatus:d.status};
  }
  case "Local Marketing Budget Planner":{
   return {location:d.location,channel:d.platform,plannedBudget:d.budget,actualSpend:d.spend,budgetRemaining:round(d.budget-d.spend),budgetUtilizationPercent:rate(d.spend,d.budget),leads:d.leads,orders:d.conversions,costPerLead:d.leads?round(d.spend/d.leads):null,costPerOrder:d.conversions?round(d.spend/d.conversions):null,attributedRevenue:d.revenue,roiPercent:roi(d.revenue,cost),netCampaignContribution:round(d.revenue-cost)};
  }
  case "Flyer/Poster Distribution Tracker":{
   const distributed=d.quantity||d.audienceSize;
   return {location:d.location,plannedQuantity:d.audienceSize,distributedQuantity:distributed,distributionCompletionPercent:rate(distributed,d.audienceSize),unitCost:d.unitCost,distributionCost:round(distributed*d.unitCost+d.spend),responses:d.leads,orders:d.conversions,responseRatePercent:rate(d.leads,distributed),conversionRateFromResponsesPercent:rate(d.conversions,d.leads),costPerResponse: d.leads?round((distributed*d.unitCost+d.spend)/d.leads):null,costPerOrder:d.conversions?round((distributed*d.unitCost+d.spend)/d.conversions):null};
  }
  case "WhatsApp Broadcast Campaign Tracker":{
   const audience=d.audienceSize||d.reach;
   return {audienceSize:audience,sent:d.reach,delivered:d.engagement,clicks:d.leads,conversions:d.conversions,deliveryRatePercent:rate(d.engagement,d.reach),clickThroughRatePercent:rate(d.leads,d.engagement),conversionRateFromClicksPercent:rate(d.conversions,d.leads),costPerConversion:d.conversions?round(cost/d.conversions):null,attributedRevenue:d.revenue,roiPercent:roi(d.revenue,cost),warning:"Use provider-reported sent, delivered, read and click counts; comply with WhatsApp opt-in and messaging policies."};
  }
  case "Referral Program Tracker":{
   return {referralCode:d.hashtags||d.title,referrer:d.partner,referredAudience:d.audienceSize,leads:d.leads,convertedCustomers:d.conversions,referralConversionPercent:rate(d.conversions,d.leads),rewardCost:round(d.discount+d.spend),costPerAcquiredCustomer:d.conversions?round(cost/d.conversions):null,attributedRevenue:d.revenue,roiPercent:roi(d.revenue,cost),rewardPerConversion:d.conversions?round(d.discount/d.conversions):null};
  }
  case "Brand Photography Checklist":
  case "Menu Photography Checklist":{
   const shots=split(d.item),done=d.designStatus==="Approved"||d.status==="Completed",missing=[...(!d.owner?["Photographer / owner"]:[]),...(!shots.length?["Shot list / menu item"]:[]),...(!d.notes?["Usage / delivery notes"]:[]),...(!done?["Final approval"]:[])];
   return {project:d.title,shotList:shots,shotCount:shots.length,owner:d.owner,approvalStatus:done?"Approved":"Pending",readinessPercent:round((4-missing.length)/4*100),missingRequirements:missing,readyToPublish:missing.length===0};
  }
  case "Marketing Spend vs Revenue Tracker":{
   return {period:d.date,channel:d.platform,totalSpend:round(cost),mediaSpend:d.spend,discountAndRewardCost:d.discount,attributedRevenue:d.revenue,roas:d.spend?round(d.revenue/d.spend):null,roiPercent:roi(d.revenue,cost),netCampaignContribution:round(d.revenue-cost),costPerLead:d.leads?round(cost/d.leads):null,costPerAcquisition:d.conversions?round(cost/d.conversions):null,leadToCustomerPercent:rate(d.conversions,d.leads),warning:"Compare like-for-like attribution windows and exclude duplicate conversions across channels."};
  }
  case "Competitor Pricing Tracker":{
   const gap=d.ourPrice-d.competitorPrice;
   return {competitor:d.competitor,item:d.item,ourPrice:d.ourPrice,competitorPrice:d.competitorPrice,priceGap:round(gap),priceGapPercent:d.competitorPrice?round(gap/d.competitorPrice*100):null,position:gap<0?"Below competitor":gap>0?"Above competitor":"Price matched",observationDate:d.date,source:d.notes};
  }
  case "SWOT Analysis Template":{
   const counts={strengths:split(d.strengths).length,weaknesses:split(d.weaknesses).length,opportunities:split(d.opportunities).length,threats:split(d.threats).length},actions=split(d.notes);
   return {business:d.title,counts,totalFactors:Object.values(counts).reduce((a,b)=>a+b,0),actionItems:actions,owner:d.owner,actionCoveragePercent:counts.weaknesses+counts.threats?rate(actions.length,counts.weaknesses+counts.threats):null,missingAreas:Object.entries(counts).filter(([,v])=>v===0).map(([k])=>k)};
  }
  default:throw new Error("No verified Marketing & Promotions workflow exists for this tool.");
 }
}
