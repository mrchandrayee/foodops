import {describe,it} from "node:test";
import assert from "node:assert/strict";
import {runMarketingTool} from "../lib/engines/marketing-promotions";
import {runSupportedTool} from "../lib/engines/menu-costing";
const base={title:"Campaign",date:"2026-12-01",endDate:"2026-12-31",platform:"Instagram",postType:"Reel",caption:"New menu",hashtags:"#food",campaign:"December",status:"Published",designStatus:"Approved",budget:10000,spend:4000,revenue:15000,discount:1000,reach:10000,engagement:1200,leads:300,conversions:90,audience:"Local diners",audienceSize:10000,location:"Bengaluru",partner:"Creator",quantity:500,unitCost:2,competitor:"Rival",item:"Biryani",ourPrice:250,competitorPrice:280,strengths:"Good food\nLocation",weaknesses:"Small parking",opportunities:"Office lunch",threats:"New entrant",owner:"Marketing lead",notes:"Improve parking\nLaunch lunch offer"};
describe("Marketing & Promotions workflows",()=>{
 it("checks content readiness without equating scheduled with published",()=>{const r=runMarketingTool("Social Media Content Calendar",{...base,status:"Scheduled",designStatus:"Not Started"});assert.equal(r.publishReady,false);assert.equal(r.creativeReadinessPercent,75)});
 it("calculates post engagement and cost per engagement",()=>{const r=runMarketingTool("Instagram/Facebook Post Planner",base);assert.equal(r.engagementRatePercent,12);assert.equal(r.costPerEngagement,3.33)});
 it("calculates campaign ROI after discount and spend",()=>{const r=runMarketingTool("Promotion & Discount ROI Tracker",base);assert.equal(r.totalCampaignCost,5000);assert.equal(r.netCampaignContribution,10000);assert.equal(r.roiPercent,200)});
 it("measures influencer engagement and acquisition costs",()=>{const r=runMarketingTool("Influencer Collaboration Tracker",base);assert.equal(r.costPerAcquisition,55.56);assert.equal(r.revenueToCostMultiple,3)});
 it("measures flyer distribution response and cost per order",()=>{const r=runMarketingTool("Flyer/Poster Distribution Tracker",base);assert.equal(r.distributionCost,5000);assert.equal(r.responseRatePercent,60);assert.equal(r.costPerOrder,55.56)});
 it("calculates WhatsApp delivery, click and conversion funnel",()=>{const r=runMarketingTool("WhatsApp Broadcast Campaign Tracker",base);assert.equal(r.deliveryRatePercent,12);assert.equal(r.clickThroughRatePercent,25);assert.equal(r.conversionRateFromClicksPercent,30)});
 it("compares competitor price positioning",()=>{const r=runMarketingTool("Competitor Pricing Tracker",base);assert.equal(r.priceGap,-30);assert.equal(r.position,"Below competitor")});
 it("counts SWOT factors and action coverage",()=>{const r=runMarketingTool("SWOT Analysis Template",base);assert.equal(r.totalFactors,4);assert.equal(r.actionItems.length,2)});
 it("rejects campaign dates in reverse order",()=>{assert.throws(()=>runMarketingTool("Promotion & Discount ROI Tracker",{...base,endDate:"2026-11-30"}),/cannot precede/)});

 it("routes duplicate Happy Hour tool names by module ID",()=>{const marketing=runSupportedTool("Happy Hour/Time-based Offer Planner",{...base},9);const beverage=runSupportedTool("Happy Hour/Time-based Offer Planner",{outlet:"Main",date:"2026-12-12",drinkName:"Mocktail",regularPrice:200,offerPrice:150,unitsSold:10,unitCost:70,discountFunding:"Restaurant",supplierFunding:0},16);assert.equal(marketing.totalCampaignCost,5000);assert.equal(beverage.totalContribution,800)});
});
