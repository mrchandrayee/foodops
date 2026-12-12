import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { runGrowthStrategyTool } from "../lib/engines/growth-strategy";

const cashBurnInput = {
  business: "FoodOps",
  currency: "INR",
  launchStartDate: "2026-12-01",
  minimumRunwayMonths: 2,
  openingCash: 500000,
  months: Array.from({ length: 6 }, (_, index) => ({
    month: index + 1,
    label: `Month ${index + 1}`,
    cashInflow: 100000,
    cashOutflow: 150000,
    notes: "",
  })),
};

describe("New Kitchen Launch Tracker", () => {
  it("Month-by-Month Cash Burn Rate Tracker (Month 1-6) rolls cash balances and runway across six months", () => {
    const result = runGrowthStrategyTool(
      "Month-by-Month Cash Burn Rate Tracker (Month 1-6)",
      cashBurnInput,
    );
    assert.equal(result.totalCashInflow, 600000);
    assert.equal(result.totalCashOutflow, 900000);
    assert.equal(result.endingCashBalance, 200000);
    assert.equal(result.averageMonthlyNetBurn, 50000);
    assert.equal(result.endingRunwayMonths, 4);
    assert.equal(result.months[0].openingBalance, 500000);
    assert.equal(result.months[5].closingCashBalance, 200000);
  });

  it("Month-by-Month Cash Burn Rate Tracker (Month 1-6) rejects duplicate or missing month numbers", () => {
    const invalid = {
      ...cashBurnInput,
      months: cashBurnInput.months.map((month, index) =>
        index === 5 ? { ...month, month: 5 } : month,
      ),
    };
    assert.throws(
      () => runGrowthStrategyTool("Month-by-Month Cash Burn Rate Tracker (Month 1-6)", invalid),
      /each month exactly once/i,
    );
  });

  it("Break-even Countdown Dashboard forecasts the first month sales exceed operating break-even", () => {
    const result = runGrowthStrategyTool("Break-even Countdown Dashboard", {
      business: "FoodOps",
      currency: "INR",
      monthlyFixedCosts: 100000,
      variableCostPercent: 50,
      currentMonthlySales: 150000,
      currentCumulativeSales: 500000,
      monthlySalesGrowthPercent: 20,
      monthsToForecast: 6,
    });
    assert.equal(result.breakEvenMonthlySales, 200000);
    assert.equal(result.currentMonthlyOperatingProfit, -25000);
    assert.equal(result.monthsToMonthlyBreakEven, 2);
    assert.equal(result.forecast[1].operatingProfit, 8000);
  });

  it("Break-even Countdown Dashboard reports no crossing when forecast growth cannot reach break-even", () => {
    const result = runGrowthStrategyTool("Break-even Countdown Dashboard", {
      business: "FoodOps",
      monthlyFixedCosts: 100000,
      variableCostPercent: 50,
      currentMonthlySales: 100000,
      currentCumulativeSales: 100000,
      monthlySalesGrowthPercent: 0,
      monthsToForecast: 6,
    });
    assert.equal(result.monthsToMonthlyBreakEven, null);
    assert.match(result.breakEvenStatus, /not reached/i);
  });

  it("Early-stage Funding/Investor Tracker separates received cash from committed and probability-weighted pipeline", () => {
    const result = runGrowthStrategyTool("Early-stage Funding/Investor Tracker", {
      business: "FoodOps",
      currency: "INR",
      fundingTarget: 5000000,
      currentCash: 1000000,
      monthlyNetBurn: 250000,
      investors: [
        {
          investor: "Angel A",
          investorType: "Angel",
          contactPerson: "Partner",
          stage: "Term Sheet",
          amountDiscussed: 2000000,
          amountCommitted: 1000000,
          amountReceived: 500000,
          probabilityPercent: 70,
          proposedEquityPercent: 5,
          expectedDecisionDate: "2027-01-01",
          nextAction: "Due diligence",
          owner: "CEO",
          notes: "",
        },
        {
          investor: "VC B",
          investorType: "VC",
          contactPerson: "Associate",
          stage: "Passed",
          amountDiscussed: 3000000,
          amountCommitted: 0,
          amountReceived: 0,
          probabilityPercent: 90,
          proposedEquityPercent: 0,
          nextAction: "Archive",
          owner: "CEO",
          notes: "",
        },
      ],
    });
    assert.equal(result.totalAmountReceived, 500000);
    assert.equal(result.totalCommitted, 1000000);
    assert.equal(result.totalWeightedPipeline, 1400000);
    assert.equal(result.fundingGap, 4500000);
    assert.equal(result.estimatedRunwayMonths, 6);
    assert.equal(result.activeConversations, 1);
    assert.equal(result.nextActions[0].investor, "Angel A");
    assert.match(result.disclaimer, /only received funds/i);
  });

  it("Early-stage Funding/Investor Tracker rejects invalid probability and equity percentages", () => {
    const input = {
      business: "FoodOps",
      fundingTarget: 1000000,
      currentCash: 100000,
      monthlyNetBurn: 10000,
      investors: [{
        investor: "Angel",
        investorType: "Angel",
        stage: "Meeting",
        amountDiscussed: 500000,
        amountCommitted: 0,
        amountReceived: 0,
        probabilityPercent: 101,
        proposedEquityPercent: 5,
        nextAction: "Meet",
        owner: "CEO",
      }],
    };
    assert.throws(
      () => runGrowthStrategyTool("Early-stage Funding/Investor Tracker", input),
    );
  });
});
