import {runCateringTool} from "@/lib/engines/catering";
import {runBeverageTool} from "@/lib/engines/beverage";
import {runTechnologyTool} from "@/lib/engines/technology-pos";
import {runOwnerDashboardTool,runOwnerCatalogTool} from "@/lib/engines/owner-dashboards";
import {runLegalInsuranceTool,runLegalCatalogTool} from "@/lib/engines/legal-insurance";
import {runGrowthStrategyTool} from "@/lib/engines/growth-strategy";
import {runEmergencyTool} from "@/lib/engines/emergency-crisis";
import {runVirtualBrandTool,runVirtualBrandCatalogTool} from "@/lib/engines/virtual-brand";
import {runTiffinTool} from "@/lib/engines/tiffin-subscription";
import {runSmallwareTool} from "@/lib/engines/smallware-depreciation";
import {runRecipeRAndDTool} from "@/lib/engines/recipe-r-and-d";
import { z } from "zod";
import { calculateDeliveryPerformance, calculateOrderAcceptance, calculateCancellation, calculatePlatformRatings, calculatePlatformAdsRoi, calculateDiscountImpact, calculatePeakHourAnalysis, calculateOrderAccuracy, calculatePlatformProfitability, calculatePackagingCost, calculateMenuListingChecklist, calculatePayoutCycle, calculateKitchenBrandComparison, calculateDarkStorePerformance, calculateAggregatorDisputes } from "@/lib/engines/platforms";
import {runWasteTool} from "@/lib/engines/waste-sustainability";
import {runFoodSafetyCatalogTool} from "@/lib/engines/food-safety";
import {runFinanceCatalogTool} from "@/lib/engines/finance-catalog";
import {runStaffCatalogTool} from "@/lib/engines/staff-catalog";
import {runMarketingTool} from "@/lib/engines/marketing-promotions";
import {calculateCompetitorPricing,calculatePortionControl,calculateMenuMatrix,calculatePopularity,calculateSeasonal,calculateReengineering,compareSubstitution,scaleStandardRecipe,rankMenuItems,projectDishLaunch} from "@/lib/engines/menu-engineering";

const unitSchema = z.enum(["g", "kg", "ml", "l", "each"]);
export const ingredientSchema = z.object({
  name: z.string().trim().min(1).max(100),
  quantity: z.number().positive(),
  unit: unitSchema,
  purchaseQuantity: z.number().positive(),
  purchaseUnit: unitSchema,
  purchaseCost: z.number().nonnegative(),
  wastagePercent: z.number().min(0).max(99).default(0),
});
export const recipeCostInputSchema = z.object({
  ingredients: z.array(ingredientSchema).min(1).max(100),
  batchYield: z.number().positive(),
  packagingPerPortion: z.number().nonnegative().default(0),
  laborPerBatch: z.number().nonnegative().default(0),
  overheadPerBatch: z.number().nonnegative().default(0),
  targetFoodCostPercent: z.number().gt(0).lte(100).default(30),
  sellingPricePerPortion: z.number().positive().optional(),
}).strict();
export type RecipeCostInput = z.infer<typeof recipeCostInputSchema>;

const unit = {
  g: { dimension: "mass", base: 1 },
  kg: { dimension: "mass", base: 1000 },
  ml: { dimension: "volume", base: 1 },
  l: { dimension: "volume", base: 1000 },
  each: { dimension: "count", base: 1 },
} as const;

function ingredientLineCost(row: RecipeCostInput["ingredients"][number]) {
  const used = unit[row.unit];
  const purchased = unit[row.purchaseUnit];
  if (used.dimension !== purchased.dimension) {
    throw new Error(`Unit mismatch for ${row.name}: ${row.unit} cannot be priced using ${row.purchaseUnit}.`);
  }
  const usedBase = row.quantity * used.base;
  const purchasedBase = row.purchaseQuantity * purchased.base;
  const rawCost = (usedBase / purchasedBase) * row.purchaseCost;
  const adjustedCost = rawCost / (1 - row.wastagePercent / 100);
  return { rawCost, adjustedCost };
}

export function calculateRecipeCost(input: unknown) {
  const data = recipeCostInputSchema.parse(input);
  const lines = data.ingredients.map((ingredient) => {
    const cost = ingredientLineCost(ingredient);
    return {
      name: ingredient.name,
      quantity: ingredient.quantity,
      unit: ingredient.unit,
      rawCost: round2(cost.rawCost),
      wastageAdjustedCost: round2(cost.adjustedCost),
      wastageCost: round2(cost.adjustedCost - cost.rawCost),
    };
  });
  const ingredientCost = lines.reduce((sum, line) => sum + line.wastageAdjustedCost, 0);
  const batchCost = ingredientCost
    + data.packagingPerPortion * data.batchYield
    + data.laborPerBatch
    + data.overheadPerBatch;
  const portionCost = batchCost / data.batchYield;
  const suggestedSellingPrice = portionCost / (data.targetFoodCostPercent / 100);
  const foodCostPercent = data.sellingPricePerPortion
    ? (portionCost / data.sellingPricePerPortion) * 100
    : null;
  return {
    currency: "INR",
    lines,
    ingredientCost: round2(ingredientCost),
    packagingCost: round2(data.packagingPerPortion * data.batchYield),
    laborCost: round2(data.laborPerBatch),
    overheadCost: round2(data.overheadPerBatch),
    batchCost: round2(batchCost),
    batchYield: data.batchYield,
    costPerPortion: round2(portionCost),
    targetFoodCostPercent: data.targetFoodCostPercent,
    suggestedSellingPrice: round2(suggestedSellingPrice),
    sellingPricePerPortion: data.sellingPricePerPortion ?? null,
    actualFoodCostPercent: foodCostPercent === null ? null : round2(foodCostPercent),
    grossContributionPerPortion: data.sellingPricePerPortion
      ? round2(data.sellingPricePerPortion - portionCost)
      : null,
  };
}

export const menuPricingInputSchema = z.object({
  costPerPortion: z.number().nonnegative(),
  targetFoodCostPercent: z.number().gt(0).lte(100),
  roundingIncrement: z.number().positive().default(1),
  sellingPrice: z.number().positive().optional(),
}).strict();

export function calculateMenuPricing(input: unknown) {
  const d = menuPricingInputSchema.parse(input);
  const raw = d.costPerPortion / (d.targetFoodCostPercent / 100);
  const suggestedPrice = Math.ceil(raw / d.roundingIncrement) * d.roundingIncrement;
  return {
    currency: "INR",
    costPerPortion: round2(d.costPerPortion),
    targetFoodCostPercent: d.targetFoodCostPercent,
    unroundedPrice: round2(raw),
    suggestedSellingPrice: round2(suggestedPrice),
    sellingPrice: d.sellingPrice ?? null,
    actualFoodCostPercent: d.sellingPrice ? round2((d.costPerPortion / d.sellingPrice) * 100) : null,
    contributionPerPortion: d.sellingPrice ? round2(d.sellingPrice - d.costPerPortion) : null,
  };
}

export const menuPricingPortfolioSchema=z.object({
 items:z.array(z.object({name:z.string().trim().min(1).max(120),category:z.string().trim().min(1).max(80),foodCost:z.number().nonnegative(),targetFoodCostPercent:z.number().gt(0).lte(100),sellingPrice:z.number().positive().optional(),unitsSold:z.number().int().nonnegative().default(0)}).strict()).min(1).max(200),
 roundingIncrement:z.number().positive().default(1),
 warningTolerancePercent:z.number().min(0).max(20).default(5)
}).strict();
export function calculateMenuPricingPortfolio(input:unknown){
 const d=menuPricingPortfolioSchema.parse(input);
 const items=d.items.map(item=>{
  const raw=item.foodCost/(item.targetFoodCostPercent/100);
  const suggestedSellingPrice=round2(Math.ceil(raw/d.roundingIncrement)*d.roundingIncrement);
  const effectivePrice=item.sellingPrice??suggestedSellingPrice;
  const actualFoodCostPercent=effectivePrice>0?round2(item.foodCost/effectivePrice*100):0;
  const delta=actualFoodCostPercent-item.targetFoodCostPercent;
  const status=delta<=0?"At Target":delta<=d.warningTolerancePercent?"Slightly Above Target":"Above Target";
  return {...item,suggestedSellingPrice,actualFoodCostPercent,contributionPerPortion:round2(effectivePrice-item.foodCost),status,priceGap:round2(suggestedSellingPrice-effectivePrice)};
 });
 const total=items.length,below=items.filter(x=>x.status==="At Target").length,slightly=items.filter(x=>x.status==="Slightly Above Target").length,above=items.filter(x=>x.status==="Above Target").length;
 const totalFoodCost=items.reduce((s,x)=>s+x.foodCost*x.unitsSold,0),totalSales=items.reduce((s,x)=>s+(x.sellingPrice??x.suggestedSellingPrice)*x.unitsSold,0);
 return {currency:"INR",items,totalItems:total,averageFoodCostPercent:round2(items.reduce((s,x)=>s+x.actualFoodCostPercent,0)/total),weightedFoodCostPercent:totalSales?round2(totalFoodCost/totalSales*100):0,atOrBelowTarget:below,slightlyAboveTarget:slightly,aboveTarget:above,atOrBelowPercent:round2(below/total*100),slightlyAbovePercent:round2(slightly/total*100),aboveTargetPercent:round2(above/total*100),totalFoodCost:round2(totalFoodCost),totalSales:round2(totalSales),totalContribution:round2(items.reduce((s,x)=>s+x.contributionPerPortion*x.unitsSold,0))};
}

export const contributionInputSchema = z.object({
  sellingPrice: z.number().positive(),
  ingredientCost: z.number().nonnegative(),
  packagingCost: z.number().nonnegative().default(0),
  platformCommissionPercent: z.number().min(0).max(100).default(0),
  paymentFeePercent: z.number().min(0).max(100).default(0),
  otherVariableCost: z.number().nonnegative().default(0),
  fixedCostsPerMonth: z.number().nonnegative().default(0),
  expectedMonthlyUnits: z.number().positive().optional(),
}).strict();

export function calculateContribution(input: unknown) {
  const d = contributionInputSchema.parse(input);
  const commission = d.sellingPrice * d.platformCommissionPercent / 100;
  const paymentFee = d.sellingPrice * d.paymentFeePercent / 100;
  const variableCost = d.ingredientCost + d.packagingCost + commission + paymentFee + d.otherVariableCost;
  const contribution = d.sellingPrice - variableCost;
  const marginPercent = contribution / d.sellingPrice * 100;
  const breakEvenUnits = d.fixedCostsPerMonth > 0 && contribution > 0
    ? Math.ceil(d.fixedCostsPerMonth / contribution)
    : d.fixedCostsPerMonth === 0 ? 0 : null;
  return {
    currency: "INR",
    variableCostPerUnit: round2(variableCost),
    commission: round2(commission),
    paymentFee: round2(paymentFee),
    contributionPerUnit: round2(contribution),
    contributionMarginPercent: round2(marginPercent),
    breakEvenUnitsPerMonth: breakEvenUnits,
    expectedMonthlyContribution: d.expectedMonthlyUnits ? round2(contribution * d.expectedMonthlyUnits) : null,
    fixedCostsPerMonth: round2(d.fixedCostsPerMonth),
  };
}

export const foodCostTrackerSchema = z.object({
  openingInventory: z.number().nonnegative(),
  purchases: z.number().nonnegative(),
  closingInventory: z.number().nonnegative(),
  netFoodSales: z.number().positive(),
  periodStart: z.string().min(1),
  periodEnd: z.string().min(1),
}).strict();

export function calculateFoodCostTracker(input: unknown) {
  const d = foodCostTrackerSchema.parse(input);
  if (d.periodEnd < d.periodStart) throw new Error("Period end must be on or after period start.");
  const foodConsumed = d.openingInventory + d.purchases - d.closingInventory;
  if (foodConsumed < 0) throw new Error("Opening inventory plus purchases cannot be lower than closing inventory.");
  return {
    currency: "INR",
    periodStart: d.periodStart,
    periodEnd: d.periodEnd,
    foodConsumed: round2(foodConsumed),
    netFoodSales: round2(d.netFoodSales),
    foodCostPercent: round2(foodConsumed / d.netFoodSales * 100),
    grossProfitBeforeOtherCosts: round2(d.netFoodSales - foodConsumed),
  };
}

export function runSupportedTool(toolName: string, input: unknown, moduleId?: number): any {
  if (moduleId === 9 && toolName === "Happy Hour/Time-based Offer Planner") return runMarketingTool(toolName, input);
  if (moduleId === 16 && toolName === "Happy Hour/Time-based Offer Planner") return runBeverageTool(toolName, input);
  switch (toolName) {
    case "Shift Roster":
    case "Overtime Calculator":
    case "Leave Register":
    case "Payroll Summary":
    case "Role & Responsibility Matrix":
    case "Staff Performance Review":
    case "Training Tracker":
    case "Tip Distribution":
    case "New Hire Checklist":
    case "Exit Checklist":
    case "Staff Cost % Dashboard":
    case "Weekly Off Planner":
    case "Incentive Calculator": return runStaffCatalogTool(toolName,input);
    case "Monthly P&L Statement":
    case "Quarterly P&L Statement":
    case "Break-even Analysis Calculator":
    case "Fixed vs Variable Cost Tracker":
    case "Cash Flow Projector (Monthly)":
    case "Cash Flow Projector (Weekly)":
    case "Working Capital Calculator":
    case "Profit Margin Dashboard":
    case "Cost Per Cover Calculator":
    case "Average Order Value Tracker":
    case "Daily/Weekly/Monthly Revenue Tracker":
    case "Expense Categorization Sheet":
    case "Petty Cash Management":
    case "Bank Reconciliation Sheet":
    case "ROI Calculator (Equipment/Renovation)":
    case "Loan & EMI Tracker": return runFinanceCatalogTool(toolName,input);
    case "FSSAI License Register":
    case "Food Handler Health Register":
    case "Allergen Register":
    case "Food Recall Plan":
    case "Incident Register":
    case "FSSAI Renewal Tracker": return runFoodSafetyCatalogTool(toolName,input);
    case "Virtual Brand Register":
    case "Brand Menu Matrix":
    case "Shared Kitchen Allocation":
    case "Brand-wise Sales":
    case "Brand Profitability": return runVirtualBrandCatalogTool(toolName,input);
    case "Legal Document Register":
    case "Agreement Renewal Tracker":
    case "Insurance Policy Register":
    case "License Renewal Calendar":
    case "Contract Checklist":
    case "Dispute Register":
    case "Legal Expense Tracker":
    case "IP & Trademark Register":
    case "Regulatory Change Log":
    case "Document Expiry Alert": return runLegalCatalogTool(toolName,input);
    case "Owner KPI Dashboard":
    case "Daily Sales Summary":
    case "Monthly Business Review":
    case "Outlet Comparison":
    case "Channel Performance":
    case "Food Cost Dashboard":
    case "Staff Cost Dashboard":
    case "Cash Position Dashboard":
    case "Profitability Summary":
    case "Exception & Alert Center":
    case "Weekly Owner Report":
    case "Business Health Score": return runOwnerCatalogTool(toolName,input);
    case "Social Media Content Calendar":
    case "Instagram/Facebook Post Planner":
    case "Promotion & Discount ROI Tracker":
    case "Festival/Seasonal Campaign Planner":
    case "Influencer Collaboration Tracker":
    case "Local Marketing Budget Planner":
    case "Flyer/Poster Distribution Tracker":
    case "WhatsApp Broadcast Campaign Tracker":
    case "Referral Program Tracker":
    case "Combo Offer Performance Tracker":
    case "Brand Photography Checklist":
    case "Menu Photography Checklist":
    case "Marketing Spend vs Revenue Tracker":
    case "Competitor Pricing Tracker":
    case "SWOT Analysis Template": return runMarketingTool(toolName,input);
    case "Waste Register":
    case "Food Waste Cost Calculator":
    case "Waste Segregation Log":
    case "Composting Tracker":
    case "Water Usage Tracker":
    case "Energy Consumption":
    case "Packaging Waste Tracker":
    case "Waste Target Dashboard":
    case "Donation Register":
    case "Sustainability Audit": return runWasteTool(toolName,input);
    case "Catering Inquiry & Quotation Tracker":
    case "Bulk Order Costing Calculator":
    case "Event Catering Checklist":
    case "Catering Staff Allocation Planner":
    case "Catering Equipment Checklist":
    case "Advance Payment & Booking Tracker":
    case "Catering Menu Customization Sheet":
    case "Post-event Feedback Tracker":
    case "Catering Profitability Analyzer":
    case "Corporate Order Contract Tracker":
      return runCateringTool(toolName,input);
    case "Bar Inventory Tracker":
    case "Liquor License Compliance Checklist":
    case "Drink Recipe/Costing Card":
    case "Bar Wastage (Spillage/Breakage) Tracker":
    case "Beverage Menu Pricing Calculator":
    case "Bar Sales Reconciliation Sheet":
    case "Excise Duty Tracker":
    case "Bar Staff Shift & Till Reconciliation":
    case "Happy Hour/Time-based Offer Planner":
    case "Wine/Liquor Stock Valuation":
    case "Mocktail/Beverage Costing Sheet":
    case "Ice & Consumables Tracker": return runBeverageTool(toolName,input);
    case "Business Registration Checklist":
    case "Shop & Establishment License Tracker":
    case "Insurance Policy Tracker":
    case "Employee Insurance/ESI Tracker":
    case "Legal Compliance Calendar":
    case "Rent Agreement Tracker":
    case "Vendor Contract Legal Checklist":
    case "Trademark/Brand Registration Tracker":
    case "Labour Law Compliance Checklist":
    case "Dispute/Legal Notice Tracker": return runLegalInsuranceTool(toolName,input);
    case "Music/PPL & Novex License Tracker":
    case "Signage & Outdoor Ad License Tracker":
    case "Miscellaneous Local Body Compliance Checklist": return runLegalInsuranceTool(toolName,input);
    case "Month-by-Month Cash Burn Rate Tracker (Month 1-6)":
    case "Break-even Countdown Dashboard":
    case "Early-stage Funding/Investor Tracker": return runGrowthStrategyTool(toolName,input);
    case "Annual Growth Plan":
    case "Quarterly OKR Tracker":
    case "Revenue Target Planner":
    case "New Product Launch":
    case "Competitor Benchmark":
    case "Customer Growth Plan":
    case "Capacity Utilization":
    case "Strategic Initiative Tracker":
    case "Growth Experiment Log":
    case "Strategy Review": return runGrowthStrategyTool(toolName,input);
    case "Emergency Contact List":
    case "Fire Safety Checklist":
    case "Power Failure Plan":
    case "Equipment Breakdown Log":
    case "Food Contamination Response":
    case "Staff Incident Report":
    case "Business Continuity Plan":
    case "Emergency Purchase Log":
    case "Crisis Communication Plan":
    case "Insurance Claim Tracker":
    case "Recovery Action Plan": return runEmergencyTool(toolName,input);
    case "New Recipe Trial Tracker":
    case "Taste Test Feedback Sheet":
    case "Ingredient Sourcing Feasibility Checker":
    case "R&D Cost vs ROI Calculator":
      return runRecipeRAndDTool(toolName,input);
    case "Crockery/Cutlery Breakage Tracker":
    case "Smallware Replacement Cost Log":
    case "Equipment Depreciation Schedule":
    case "Asset Register (Kitchen Equipment)":
      return runSmallwareTool(toolName,input);
    case "Subscription Plan Pricing Calculator":
    case "Weekly/Monthly Meal Plan Cost Tracker":
    case "Subscriber Database & Renewal Tracker":
    case "Corporate Tie-up Contract Tracker":
    case "Meal Plan Customization Sheet": return runTiffinTool(toolName,input);
    case "Multi-brand Cost Allocation Sheet":
    case "Virtual Brand P&L Comparator":
    case "Brand-wise Platform Performance Tracker":
    case "New Virtual Brand Launch Checklist":
    case "Shared Staff/Equipment Cost Splitter": return runVirtualBrandTool(toolName,input);
    case "Daily Business Snapshot Dashboard":
    case "Weekly Performance Dashboard":
    case "Monthly KPI Dashboard":
    case "Multi-location Comparison Dashboard":
    case "Top-selling Items Dashboard":
    case "Cost Control Dashboard":
    case "Staff Productivity Dashboard":
    case "Customer Satisfaction Dashboard":
    case "Cash vs Digital Payment Ratio":
    case "Revenue Per Square Foot Calculator":
    case "Labor Cost % of Revenue Dashboard":
    case "Prime Cost Tracker": return runOwnerDashboardTool(toolName,input);
    case "POS Readiness Checklist":
    case "POS Device Register":
    case "Software Subscription Register":
    case "Integration Credentials Register":
    case "Printer & Network Checklist":
    case "API Integration Tracker":
    case "Cybersecurity Checklist":
    case "POS Downtime Log":
    case "IT Asset Register":
    case "POS System Comparison Checklist":
    case "Daily POS Sales Report Template":
    case "POS-to-Accounting Reconciliation":
    case "Digital Menu QR Code Tracker":
    case "Online Ordering Website Performance":
    case "Payment Gateway Reconciliation":
    case "Software Subscription Cost Tracker":
    case "Data Backup Checklist":
    case "Staff POS Training Checklist":
    case "Tech Troubleshooting Log": return runTechnologyTool(toolName,input);
    case "Recipe Cost Calculator":
    case "Combo/Thali Cost Calculator":
    case "Bulk Recipe Costing":
    case "Beverage Recipe Costing":
      return calculateRecipeCost(input);
    case "Menu Pricing (Food Cost %)":
    case "Beverage Pricing":
      return calculateMenuPricing(input);
    case "Contribution Margin Calculator":
    case "Contribution Margin":
      return calculateContribution(input);
    case "Food Cost % Tracker":
      return calculateFoodCostTracker(input);
    case "Delivery Time Analysis Sheet": return calculateDeliveryPerformance(input);
    case "Order Acceptance Rate Tracker": return calculateOrderAcceptance(input);
    case "Order Cancellation/Rejection Tracker": return calculateCancellation(input);
    case "Platform Rating & Review Tracker": return calculatePlatformRatings(input);
    case "Platform Ads/Promotion ROI Tracker": return calculatePlatformAdsRoi(input);
    case "Discount/Offer Impact Analyzer": return calculateDiscountImpact(input);
    case "Peak Hour Order Analysis": return calculatePeakHourAnalysis(input);
    case "Online Order Accuracy Tracker": return calculateOrderAccuracy(input);
    case "Platform-wise Profitability Comparison": return calculatePlatformProfitability(input);
    case "Packaging Cost Tracker": return calculatePackagingCost(input);
    case "Menu Listing Optimization Checklist": return calculateMenuListingChecklist(input);
    case "Platform Payout Cycle Tracker": return calculatePayoutCycle(input);
    case "Multi-Kitchen/Brand Performance Comparator": return calculateKitchenBrandComparison(input);
    case "Dark Store Location Performance Tracker": return calculateDarkStorePerformance(input);
    case "Aggregator Complaint/Dispute Tracker": return calculateAggregatorDisputes(input);
    case "Menu Pricing (Competitor-Based)": return calculateCompetitorPricing(input);
    case "Portion Control Sheet": return calculatePortionControl(input);
    case "Menu Profitability Matrix": return calculateMenuMatrix(input);
    case "Menu Item Popularity Tracker": return calculatePopularity(input);
    case "Seasonal Menu Planner": return calculateSeasonal(input);
    case "Menu Re-engineering Worksheet": return calculateReengineering(input);
    case "Ingredient Substitution Comparator": return compareSubstitution(input);
    case "Recipe Standardization Sheet": return scaleStandardRecipe(input);
    case "Menu Item Ranking Dashboard": return rankMenuItems(input);
    case "New Dish Launch Cost-Profit Projector": return projectDishLaunch(input);
    default:
      throw new Error("This tool does not have a verified calculation workflow yet.");
  }
}

function round2(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
