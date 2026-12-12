# FoodOps 324-tool completion matrix

> Generated from `frontend/data/catalog.json` and `frontend/lib/engines/menu-costing.ts` on 2026-12-12. This is an implementation audit baseline, not a claim that a dispatcher case is a complete workflow.

## Scope

- Modules: 29
- Catalogue tools: 324
- Exact catalogue tool names matched to a central engine dispatcher case at this revision: 180 of 324. A missing central case does not automatically mean a tool is missing; several modules execute through dedicated authenticated APIs and module workspaces.
- Exact catalogue names without a central dispatcher case: 144
- Dedicated module workspaces imported by the application: 32 (a component import alone is not acceptance evidence).

## Definition of done for each tool

A tool is **complete** only when all of these are evidenced:

1. A tool-specific UI with correct field types, units, defaults, required fields and accessible validation.
2. A domain service with deterministic business rules, edge-case handling, decimal/rounding policy and typed output.
3. Authenticated API execution with organization/outlet tenant authorization on every read and write.
4. Durable persistence through the existing authenticated database APIs, with tenant/outlet isolation, auditability and relational constraints where the workflow requires structured records. PostgreSQL migration/cutover is explicitly out of scope for this implementation branch and will be handled separately by the user.
5. Unit tests for normal, boundary and invalid inputs; integration tests for persistence and tenant isolation; end-to-end workflow test.
6. Export/report behavior where the catalogue promises a report, tracker, dashboard or register.
7. Documentation of assumptions, applicable jurisdiction, integrations and external prerequisites.

A dispatcher case, a form, a generic record save, or a catalogue listing does not satisfy these criteria on its own. “Implemented — tests pending” records code-level workflow evidence only; it is not the same as CI-verified, staging-accepted or released. No tool is marked fully complete until all acceptance evidence and CI results are present.

## Tool-by-tool inventory

### 0. Menu Engineering & Costing

| Catalogue tool | Engine dispatch evidence | Acceptance status |
|---|---|---|
| Recipe Cost Calculator | Exact dispatcher case exists |  **Implemented — tests pending CI** — dedicated costing engine and menu-specific workspace/form; menu engine tests present |
| Menu Pricing (Food Cost %) | Exact dispatcher case exists |  **Implemented — tests pending CI** — dedicated costing engine and menu-specific workspace/form; menu engine tests present |
| Menu Pricing (Competitor-Based) | Exact dispatcher case exists |  **Implemented — tests pending CI** — dedicated costing engine and menu-specific workspace/form; menu engine tests present |
| Portion Control Sheet | Exact dispatcher case exists |  **Implemented — tests pending CI** — dedicated costing engine and menu-specific workspace/form; menu engine tests present |
| Menu Profitability Matrix | Exact dispatcher case exists |  **Implemented — tests pending CI** — dedicated costing engine and menu-specific workspace/form; menu engine tests present |
| Contribution Margin Calculator | Exact dispatcher case exists |  **Implemented — tests pending CI** — dedicated costing engine and menu-specific workspace/form; menu engine tests present |
| Menu Item Popularity Tracker | Exact dispatcher case exists |  **Implemented — tests pending CI** — dedicated costing engine and menu-specific workspace/form; menu engine tests present |
| Seasonal Menu Planner | Exact dispatcher case exists |  **Implemented — tests pending CI** — dedicated costing engine and menu-specific workspace/form; menu engine tests present |
| Combo/Thali Cost Calculator | Exact dispatcher case exists |  **Implemented — tests pending CI** — dedicated costing engine and menu-specific workspace/form; menu engine tests present |
| Menu Re-engineering Worksheet | Exact dispatcher case exists |  **Implemented — tests pending CI** — dedicated costing engine and menu-specific workspace/form; menu engine tests present |
| Ingredient Substitution Comparator | Exact dispatcher case exists |  **Implemented — tests pending CI** — dedicated costing engine and menu-specific workspace/form; menu engine tests present |
| Recipe Standardization Sheet | Exact dispatcher case exists |  **Implemented — tests pending CI** — dedicated costing engine and menu-specific workspace/form; menu engine tests present |
| Menu Item Ranking Dashboard | Exact dispatcher case exists |  **Implemented — tests pending CI** — dedicated costing engine and menu-specific workspace/form; menu engine tests present |
| Food Cost % Tracker | Exact dispatcher case exists |  **Implemented — tests pending CI** — dedicated costing engine and menu-specific workspace/form; menu engine tests present |
| New Dish Launch Cost-Profit Projector | Exact dispatcher case exists |  **Implemented — tests pending CI** — dedicated costing engine and menu-specific workspace/form; menu engine tests present |

### 1. Inventory Management

| Catalogue tool | Engine dispatch evidence | Acceptance status |
|---|---|---|
| Raw Material Master Stock Tracker | Dedicated workspace/API evidence exists |  **Implemented — tests pending** — dedicated inventory ledger workspace and authenticated inventory API; automated acceptance tests pending |
| Daily Stock In/Out Register | Dedicated workspace/API evidence exists |  **Implemented — tests pending** — dedicated inventory ledger workspace and authenticated inventory API; automated acceptance tests pending |
| Reorder Level & Quantity Calculator | Dedicated workspace/API evidence exists |  **Implemented — tests pending** — dedicated inventory ledger workspace and authenticated inventory API; automated acceptance tests pending |
| Wastage & Spoilage Tracker | Dedicated workspace/API evidence exists |  **Implemented — tests pending** — dedicated inventory ledger workspace and authenticated inventory API; automated acceptance tests pending |
| Vendor-wise Purchase Log | Dedicated workspace/API evidence exists |  **Implemented — tests pending** — dedicated inventory ledger workspace and authenticated inventory API; automated acceptance tests pending |
| FIFO Stock Valuation Sheet | Dedicated workspace/API evidence exists |  **Implemented — tests pending** — dedicated inventory ledger workspace and authenticated inventory API; automated acceptance tests pending |
| Weighted Average Stock Valuation | Dedicated workspace/API evidence exists |  **Implemented — tests pending** — dedicated inventory ledger workspace and authenticated inventory API; automated acceptance tests pending |
| Daily Consumption Report | Dedicated workspace/API evidence exists |  **Implemented — tests pending** — dedicated inventory ledger workspace and authenticated inventory API; automated acceptance tests pending |
| Stock Aging Report | Dedicated workspace/API evidence exists |  **Implemented — tests pending** — dedicated inventory ledger workspace and authenticated inventory API; automated acceptance tests pending |
| Perishable Items Expiry Tracker | Dedicated workspace/API evidence exists |  **Implemented — tests pending** — dedicated inventory ledger workspace and authenticated inventory API; automated acceptance tests pending |
| Dry Store Inventory Sheet | Dedicated workspace/API evidence exists |  **Implemented — tests pending** — dedicated inventory ledger workspace and authenticated inventory API; automated acceptance tests pending |
| Cold Storage Inventory Sheet | Dedicated workspace/API evidence exists |  **Implemented — tests pending** — dedicated inventory ledger workspace and authenticated inventory API; automated acceptance tests pending |
| Bar/Beverage Inventory Tracker | Dedicated workspace/API evidence exists |  **Implemented — tests pending** — dedicated inventory ledger workspace and authenticated inventory API; automated acceptance tests pending |
| Packaging Material Tracker | Dedicated workspace/API evidence exists |  **Implemented — tests pending** — dedicated inventory ledger workspace and authenticated inventory API; automated acceptance tests pending |
| Physical Stock Count Reconciliation | Dedicated workspace/API evidence exists |  **Implemented — tests pending** — dedicated inventory ledger workspace and authenticated inventory API; automated acceptance tests pending |
| Inventory Variance Report | Dedicated workspace/API evidence exists |  **Implemented — tests pending** — dedicated inventory ledger workspace and authenticated inventory API; automated acceptance tests pending |

### 2. Vendor & Procurement

| Catalogue tool | Engine dispatch evidence | Acceptance status |
|---|---|---|
| Vendor Master Database | Dedicated authenticated procurement/vendor API exists |  **Implemented — tests pending** — supplier, sourcing, purchasing, GRN, payable, return and credit-note workflows in tenant/outlet-scoped APIs; acceptance tests pending |
| Vendor Comparison Sheet | Dedicated authenticated procurement/vendor API exists |  **Implemented — tests pending** — supplier, sourcing, purchasing, GRN, payable, return and credit-note workflows in tenant/outlet-scoped APIs; acceptance tests pending |
| Purchase Order Generator | Dedicated authenticated procurement/vendor API exists |  **Implemented — tests pending** — supplier, sourcing, purchasing, GRN, payable, return and credit-note workflows in tenant/outlet-scoped APIs; acceptance tests pending |
| Purchase Requisition Form | Dedicated authenticated procurement/vendor API exists |  **Implemented — tests pending** — supplier, sourcing, purchasing, GRN, payable, return and credit-note workflows in tenant/outlet-scoped APIs; acceptance tests pending |
| Price Negotiation Tracker | Dedicated authenticated procurement/vendor API exists |  **Implemented — tests pending** — supplier, sourcing, purchasing, GRN, payable, return and credit-note workflows in tenant/outlet-scoped APIs; acceptance tests pending |
| Vendor Payment Due Tracker | Dedicated authenticated procurement/vendor API exists |  **Implemented — tests pending** — supplier, sourcing, purchasing, GRN, payable, return and credit-note workflows in tenant/outlet-scoped APIs; acceptance tests pending |
| Vendor Rating & Performance Scorecard | Dedicated authenticated procurement/vendor API exists |  **Implemented — tests pending** — supplier, sourcing, purchasing, GRN, payable, return and credit-note workflows in tenant/outlet-scoped APIs; acceptance tests pending |
| GRN Template | Dedicated authenticated procurement/vendor API exists |  **Implemented — tests pending** — supplier, sourcing, purchasing, GRN, payable, return and credit-note workflows in tenant/outlet-scoped APIs; acceptance tests pending |
| Purchase Return/Rejection Tracker | Dedicated vendor API workflow exists |  **Implemented — tests pending** — authenticated return API, stock issue ledger, batch decrement, expected vendor credit and credit-note tracking; unit tests added |
| Bulk Order Savings Calculator | Dedicated authenticated procurement/vendor API exists |  **Implemented — tests pending** — supplier, sourcing, purchasing, GRN, payable, return and credit-note workflows in tenant/outlet-scoped APIs; acceptance tests pending |
| Alternate Vendor Backup List | Dedicated authenticated procurement/vendor API exists |  **Implemented — tests pending** — supplier, sourcing, purchasing, GRN, payable, return and credit-note workflows in tenant/outlet-scoped APIs; acceptance tests pending |
| Contract/Agreement Tracker | Dedicated authenticated procurement/vendor API exists |  **Implemented — tests pending** — supplier, sourcing, purchasing, GRN, payable, return and credit-note workflows in tenant/outlet-scoped APIs; acceptance tests pending |
| Local vs Wholesale Market Price Comparator | Dedicated authenticated procurement/vendor API exists |  **Implemented — tests pending** — supplier, sourcing, purchasing, GRN, payable, return and credit-note workflows in tenant/outlet-scoped APIs; acceptance tests pending |

### 3. Financial Management

| Catalogue tool | Engine dispatch evidence | Acceptance status |
|---|---|---|
| Daily Sales Reconciliation | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Daily Cash Register Reconciliation | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Monthly P&L Statement | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated financial calculation engine, JSON workspace and saved reports; unit tests added |
| Quarterly P&L Statement | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated financial calculation engine, JSON workspace and saved reports; unit tests added |
| Break-even Analysis Calculator | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated financial calculation engine, JSON workspace and saved reports; unit tests added |
| Fixed vs Variable Cost Tracker | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated financial calculation engine, JSON workspace and saved reports; unit tests added |
| Cash Flow Projector (Monthly) | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated financial calculation engine, JSON workspace and saved reports; unit tests added |
| Cash Flow Projector (Weekly) | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated financial calculation engine, JSON workspace and saved reports; unit tests added |
| Working Capital Calculator | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated financial calculation engine, JSON workspace and saved reports; unit tests added |
| Profit Margin Dashboard | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated financial calculation engine, JSON workspace and saved reports; unit tests added |
| Cost Per Cover Calculator | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated financial calculation engine, JSON workspace and saved reports; unit tests added |
| Average Order Value Tracker | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated financial calculation engine, JSON workspace and saved reports; unit tests added |
| Daily/Weekly/Monthly Revenue Tracker | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated financial calculation engine, JSON workspace and saved reports; unit tests added |
| Expense Categorization Sheet | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated financial calculation engine, JSON workspace and saved reports; unit tests added |
| Petty Cash Management | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated financial calculation engine, JSON workspace and saved reports; unit tests added |
| Bank Reconciliation Sheet | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated financial calculation engine, JSON workspace and saved reports; unit tests added |
| ROI Calculator (Equipment/Renovation) | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated financial calculation engine, JSON workspace and saved reports; unit tests added |
| Loan & EMI Tracker | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated financial calculation engine, JSON workspace and saved reports; unit tests added |

### 4. GST & Taxation

| Catalogue tool | Engine dispatch evidence | Acceptance status |
|---|---|---|
| GST Sales Register | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| GST Purchase Register | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Input Tax Credit Tracker | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| GSTR-1 Preparation | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| GSTR-3B Preparation | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| GST Summary | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Tax Invoice Register | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Credit Note Register | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| E-way Bill Checklist | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| GST Reconciliation | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |

### 5. Staff & HR Management

| Catalogue tool | Engine dispatch evidence | Acceptance status |
|---|---|---|
| Staff Master | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Staff Attendance | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Shift Roster | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated staff calculation engine, HR workspace and saved reports; unit tests added |
| Salary Sheet | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Staff Advances | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Overtime Calculator | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated staff calculation engine, HR workspace and saved reports; unit tests added |
| Leave Register | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated staff calculation engine, HR workspace and saved reports; unit tests added |
| Payroll Summary | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated staff calculation engine, HR workspace and saved reports; unit tests added |
| Role & Responsibility Matrix | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated staff calculation engine, HR workspace and saved reports; unit tests added |
| Staff Performance Review | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated staff calculation engine, HR workspace and saved reports; unit tests added |
| Training Tracker | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated staff calculation engine, HR workspace and saved reports; unit tests added |
| Tip Distribution | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated staff calculation engine, HR workspace and saved reports; unit tests added |
| New Hire Checklist | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated staff calculation engine, HR workspace and saved reports; unit tests added |
| Exit Checklist | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated staff calculation engine, HR workspace and saved reports; unit tests added |
| Staff Cost % Dashboard | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated staff calculation engine, HR workspace and saved reports; unit tests added |
| Weekly Off Planner | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated staff calculation engine, HR workspace and saved reports; unit tests added |
| Incentive Calculator | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated staff calculation engine, HR workspace and saved reports; unit tests added |

### 6. FSSAI & Food Safety

| Catalogue tool | Engine dispatch evidence | Acceptance status |
|---|---|---|
| FSSAI License Register | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated FSSAI / food-safety calculation workspace, validated registers and saved records; unit tests added |
| Daily Hygiene Checklist | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Temperature Log | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Cleaning Schedule | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Pest Control Register | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Food Handler Health Register | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated FSSAI / food-safety calculation workspace, validated registers and saved records; unit tests added |
| Water Quality Log | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Food Safety Audit | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Allergen Register | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated FSSAI / food-safety calculation workspace, validated registers and saved records; unit tests added |
| Oil Quality Log | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Food Recall Plan | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated FSSAI / food-safety calculation workspace, validated registers and saved records; unit tests added |
| Incident Register | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated FSSAI / food-safety calculation workspace, validated registers and saved records; unit tests added |
| FSSAI Renewal Tracker | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated FSSAI / food-safety calculation workspace, validated registers and saved records; unit tests added |
| Compliance Master Checklist | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |

### 7. Cloud Kitchen & Platforms

| Catalogue tool | Engine dispatch evidence | Acceptance status |
|---|---|---|
| Multi-Platform Order Tracker (Zomato/Swiggy/others) | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Platform Commission Calculator | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Platform-wise Profitability Comparison | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, workspace, save flow and unit test added; CI execution still pending |
| Net Payout Reconciliation Sheet | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Packaging Cost Tracker | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, workspace, save flow and unit test added; CI execution still pending |
| Delivery Time Analysis Sheet | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Order Acceptance Rate Tracker | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Order Cancellation/Rejection Tracker | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Platform Rating & Review Tracker | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Platform Ads/Promotion ROI Tracker | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Peak Hour Order Analysis | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Menu Listing Optimization Checklist | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, workspace, save flow and unit test added; CI execution still pending |
| Discount/Offer Impact Analyzer | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Platform Payout Cycle Tracker | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, workspace, save flow and unit test added; CI execution still pending |
| Multi-Kitchen/Brand Performance Comparator | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, workspace, save flow and unit test added; CI execution still pending |
| Dark Store Location Performance Tracker | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, workspace, save flow and unit test added; CI execution still pending |
| Aggregator Complaint/Dispute Tracker | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, workspace, save flow and unit test added; CI execution still pending |
| Online Order Accuracy Tracker | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |

### 8. Customer Relationship

| Catalogue tool | Engine dispatch evidence | Acceptance status |
|---|---|---|
| Customer Database | Dedicated workspace/API evidence exists |  **Implemented — tests pending** — dedicated tenant-scoped CRM workspace and authenticated customer API; automated acceptance tests pending |
| Customer Feedback Tracker | Dedicated workspace/API evidence exists |  **Implemented — tests pending** — dedicated tenant-scoped CRM workspace and authenticated customer API; automated acceptance tests pending |
| Google/Zomato Review Response Templates | Dedicated workspace/API evidence exists |  **Implemented — tests pending** — dedicated tenant-scoped CRM workspace and authenticated customer API; automated acceptance tests pending |
| Loyalty Program Calculator | Dedicated workspace/API evidence exists |  **Implemented — tests pending** — dedicated tenant-scoped CRM workspace and authenticated customer API; automated acceptance tests pending |
| Repeat Customer Rate Tracker | Dedicated workspace/API evidence exists |  **Implemented — tests pending** — dedicated tenant-scoped CRM workspace and authenticated customer API; automated acceptance tests pending |
| Customer Complaint Resolution Log | Dedicated workspace/API evidence exists |  **Implemented — tests pending** — dedicated tenant-scoped CRM workspace and authenticated customer API; automated acceptance tests pending |
| NPS Tracker | Dedicated workspace/API evidence exists |  **Implemented — tests pending** — dedicated tenant-scoped CRM workspace and authenticated customer API; automated acceptance tests pending |
| Customer Lifetime Value Calculator | Dedicated workspace/API evidence exists |  **Implemented — tests pending** — dedicated tenant-scoped CRM workspace and authenticated customer API; automated acceptance tests pending |
| Birthday/Anniversary Offer Tracker | Dedicated workspace/API evidence exists |  **Implemented — tests pending** — dedicated tenant-scoped CRM workspace and authenticated customer API; automated acceptance tests pending |
| Customer Segmentation Sheet | Dedicated workspace/API evidence exists |  **Implemented — tests pending** — dedicated tenant-scoped CRM workspace and authenticated customer API; automated acceptance tests pending |
| Feedback Survey Template | Dedicated workspace/API evidence exists |  **Implemented — tests pending** — dedicated tenant-scoped CRM workspace and authenticated customer API; automated acceptance tests pending |
| Negative Review Action Tracker | Dedicated workspace/API evidence exists |  **Implemented — tests pending** — dedicated tenant-scoped CRM workspace and authenticated customer API; automated acceptance tests pending |
| Customer Acquisition Cost Calculator | Dedicated workspace/API evidence exists |  **Implemented — tests pending** — dedicated tenant-scoped CRM workspace and authenticated customer API; automated acceptance tests pending |

### 9. Marketing & Promotions

| Catalogue tool | Engine dispatch evidence | Acceptance status |
|---|---|---|
| Social Media Content Calendar | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, marketing workspace calculation flow, save flow and unit test added; CI execution still pending |
| Instagram/Facebook Post Planner | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, marketing workspace calculation flow, save flow and unit test added; CI execution still pending |
| Promotion & Discount ROI Tracker | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, marketing workspace calculation flow, save flow and unit test added; CI execution still pending |
| Festival/Seasonal Campaign Planner | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, marketing workspace calculation flow, save flow and unit test added; CI execution still pending |
| Influencer Collaboration Tracker | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, marketing workspace calculation flow, save flow and unit test added; CI execution still pending |
| Local Marketing Budget Planner | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, marketing workspace calculation flow, save flow and unit test added; CI execution still pending |
| Flyer/Poster Distribution Tracker | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, marketing workspace calculation flow, save flow and unit test added; CI execution still pending |
| WhatsApp Broadcast Campaign Tracker | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, marketing workspace calculation flow, save flow and unit test added; CI execution still pending |
| Referral Program Tracker | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, marketing workspace calculation flow, save flow and unit test added; CI execution still pending |
| Combo Offer Performance Tracker | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, marketing workspace calculation flow, save flow and unit test added; CI execution still pending |
| Happy Hour/Time-based Offer Planner | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, marketing workspace calculation flow, save flow and unit test added; CI execution still pending |
| Brand Photography Checklist | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, marketing workspace calculation flow, save flow and unit test added; CI execution still pending |
| Menu Photography Checklist | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, marketing workspace calculation flow, save flow and unit test added; CI execution still pending |
| Marketing Spend vs Revenue Tracker | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, marketing workspace calculation flow, save flow and unit test added; CI execution still pending |
| Competitor Pricing Tracker | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, marketing workspace calculation flow, save flow and unit test added; CI execution still pending |
| SWOT Analysis Template | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, marketing workspace calculation flow, save flow and unit test added; CI execution still pending |

### 10. Kitchen Operations & SOPs

| Catalogue tool | Engine dispatch evidence | Acceptance status |
|---|---|---|
| Daily Prep Checklist | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Opening Checklist (Kitchen) | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Closing Checklist (Kitchen) | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Equipment Maintenance Log | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Equipment Breakdown/Repair Tracker | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Kitchen SOP Templates (Station-wise) | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Recipe Card Templates | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Daily Hygiene Checklist | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Weekly Deep-cleaning Checklist | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Kitchen Workflow/Station Mapping | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Order-to-Table Time Tracker | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Food Preparation Time Tracker | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Kitchen Equipment Inventory Register | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Gas/LPG Consumption Tracker | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Waste Segregation Checklist | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |

### 11. Table & Dine-in Management

| Catalogue tool | Engine dispatch evidence | Acceptance status |
|---|---|---|
| Table Layout & Seating Chart | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Table Turnover Rate Tracker | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Reservation Management Sheet | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Peak Hour Occupancy Analysis | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Average Dining Time Tracker | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Waitlist Management Sheet | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Special Event/Party Booking Tracker | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Table-wise Revenue Tracker | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Server Section Assignment Sheet | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Complimentary/Comp Tracker | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Bill Splitting Calculator | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Guest Preference/Allergy Log | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |

### 12. Delivery & Logistics

| Catalogue tool | Engine dispatch evidence | Acceptance status |
|---|---|---|
| Delivery Partner Database | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Delivery Partner Performance Tracker | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Delivery Radius & Zone Mapper | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Order Fulfillment Time Tracker | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Delivery Cost Per Order Calculator | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Fuel/Vehicle Expense Tracker | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Delivery Delay Analysis Sheet | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Cold-chain Delivery Compliance | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Delivery Partner Incentive Calculator | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Third-party vs In-house Comparator | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Delivery Complaint Tracker | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Route Optimization Planner | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |

### 13. Business Setup & Planning

| Catalogue tool | Engine dispatch evidence | Acceptance status |
|---|---|---|
| Restaurant Business Plan Template | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Cloud Kitchen Business Plan Template | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Startup Cost Calculator | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Location Analysis & Footfall Estimator | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Rent vs Revenue Ratio Calculator | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Licensing Checklist (All Licenses) | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Kitchen Equipment Setup Cost Estimator | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Interior/Renovation Budget Planner | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Break-even Timeline Projector | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Funding Requirement Calculator | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Vendor Onboarding Plan | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Soft Launch Checklist | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Grand Opening Checklist | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Year 1 Milestone Tracker | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |

### 14. Franchise & Multi-Outlet

| Catalogue tool | Engine dispatch evidence | Acceptance status |
|---|---|---|
| Franchise Cost Calculator | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Franchise ROI Projector | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Multi-outlet Performance Dashboard | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Outlet-wise P&L Comparator | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Central Kitchen Cost Allocation Sheet | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Franchise Agreement Checklist | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| New Outlet Feasibility Study | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Territory Mapping Sheet | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Franchise Royalty Calculator | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Multi-brand Cloud Kitchen Comparator | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Expansion Budget Planner | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Outlet Standardization Checklist | No exact dispatcher case found | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |

### 15. Waste & Sustainability

| Catalogue tool | Engine dispatch evidence | Acceptance status |
|---|---|---|
| Waste Register | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, workspace, save flow and unit test added; CI execution still pending |
| Food Waste Cost Calculator | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, workspace, save flow and unit test added; CI execution still pending |
| Waste Segregation Log | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, workspace, save flow and unit test added; CI execution still pending |
| Composting Tracker | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, workspace, save flow and unit test added; CI execution still pending |
| Water Usage Tracker | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, workspace, save flow and unit test added; CI execution still pending |
| Energy Consumption | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, workspace, save flow and unit test added; CI execution still pending |
| Packaging Waste Tracker | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, workspace, save flow and unit test added; CI execution still pending |
| Waste Target Dashboard | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, workspace, save flow and unit test added; CI execution still pending |
| Donation Register | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, workspace, save flow and unit test added; CI execution still pending |
| Sustainability Audit | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, workspace, save flow and unit test added; CI execution still pending |

### 16. Beverage & Bar Management

| Catalogue tool | Engine dispatch evidence | Acceptance status |
|---|---|---|
| Bar Inventory Tracker | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated beverage engine and workspace; missing mocktail form added and tests added; CI pending |
| Liquor License Compliance Checklist | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated beverage engine and workspace; missing mocktail form added and tests added; CI pending |
| Drink Recipe/Costing Card | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated beverage engine and workspace; missing mocktail form added and tests added; CI pending |
| Bar Wastage (Spillage/Breakage) Tracker | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated beverage engine and workspace; missing mocktail form added and tests added; CI pending |
| Beverage Menu Pricing Calculator | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated beverage engine and workspace; missing mocktail form added and tests added; CI pending |
| Bar Sales Reconciliation Sheet | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated beverage engine and workspace; missing mocktail form added and tests added; CI pending |
| Excise Duty Tracker | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated beverage engine and workspace; missing mocktail form added and tests added; CI pending |
| Bar Staff Shift & Till Reconciliation | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated beverage engine and workspace; missing mocktail form added and tests added; CI pending |
| Happy Hour/Time-based Offer Planner | Exact dispatcher case exists | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Wine/Liquor Stock Valuation | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated beverage engine and workspace; missing mocktail form added and tests added; CI pending |
| Mocktail/Beverage Costing Sheet | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated beverage engine and workspace; missing mocktail form added and tests added; CI pending |
| Ice & Consumables Tracker | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated beverage engine and workspace; missing mocktail form added and tests added; CI pending |

### 17. Catering & Bulk Orders

| Catalogue tool | Engine dispatch evidence | Acceptance status |
|---|---|---|
| Catering Inquiry & Quotation Tracker | Exact dispatcher case exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| Bulk Order Costing Calculator | Exact dispatcher case exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| Event Catering Checklist | Exact dispatcher case exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| Catering Staff Allocation Planner | Exact dispatcher case exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| Catering Equipment Checklist | Exact dispatcher case exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| Advance Payment & Booking Tracker | Exact dispatcher case exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| Catering Menu Customization Sheet | Exact dispatcher case exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| Post-event Feedback Tracker | Exact dispatcher case exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| Catering Profitability Analyzer | Exact dispatcher case exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| Corporate Order Contract Tracker | Exact dispatcher case exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |

### 18. Technology & POS

| Catalogue tool | Engine dispatch evidence | Acceptance status |
|---|---|---|
| POS Readiness Checklist | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, workspace, save flow and unit test added; CI execution still pending |
| POS Device Register | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, workspace, save flow and unit test added; CI execution still pending |
| Software Subscription Register | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, workspace, save flow and unit test added; CI execution still pending |
| Integration Credentials Register | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, workspace, save flow and unit test added; CI execution still pending |
| Printer & Network Checklist | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, workspace, save flow and unit test added; CI execution still pending |
| API Integration Tracker | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, workspace, save flow and unit test added; CI execution still pending |
| Data Backup Checklist | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, workspace, save flow and unit test added; CI execution still pending |
| Cybersecurity Checklist | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, workspace, save flow and unit test added; CI execution still pending |
| POS Downtime Log | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, workspace, save flow and unit test added; CI execution still pending |
| IT Asset Register | Exact dispatcher case exists | **Implemented — tests pending** — dedicated engine, workspace, save flow and unit test added; CI execution still pending |

### 19. Legal & Insurance

| Catalogue tool | Engine dispatch evidence | Acceptance status |
|---|---|---|
| Legal Document Register | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated catalogue engine, register workspace, authenticated save flow and unit tests added; CI pending |
| Agreement Renewal Tracker | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated catalogue engine, register workspace, authenticated save flow and unit tests added; CI pending |
| Insurance Policy Register | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated catalogue engine, register workspace, authenticated save flow and unit tests added; CI pending |
| License Renewal Calendar | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated catalogue engine, register workspace, authenticated save flow and unit tests added; CI pending |
| Contract Checklist | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated catalogue engine, register workspace, authenticated save flow and unit tests added; CI pending |
| Dispute Register | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated catalogue engine, register workspace, authenticated save flow and unit tests added; CI pending |
| Legal Expense Tracker | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated catalogue engine, register workspace, authenticated save flow and unit tests added; CI pending |
| IP & Trademark Register | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated catalogue engine, register workspace, authenticated save flow and unit tests added; CI pending |
| Regulatory Change Log | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated catalogue engine, register workspace, authenticated save flow and unit tests added; CI pending |
| Document Expiry Alert | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated catalogue engine, register workspace, authenticated save flow and unit tests added; CI pending |

### 20. Owner Dashboards

| Catalogue tool | Engine dispatch evidence | Acceptance status |
|---|---|---|
| Owner KPI Dashboard | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated catalogue engine, JSON input workspace, authenticated save flow and unit tests added; CI pending |
| Daily Sales Summary | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated catalogue engine, JSON input workspace, authenticated save flow and unit tests added; CI pending |
| Monthly Business Review | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated catalogue engine, JSON input workspace, authenticated save flow and unit tests added; CI pending |
| Outlet Comparison | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated catalogue engine, JSON input workspace, authenticated save flow and unit tests added; CI pending |
| Channel Performance | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated catalogue engine, JSON input workspace, authenticated save flow and unit tests added; CI pending |
| Food Cost Dashboard | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated catalogue engine, JSON input workspace, authenticated save flow and unit tests added; CI pending |
| Staff Cost Dashboard | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated catalogue engine, JSON input workspace, authenticated save flow and unit tests added; CI pending |
| Cash Position Dashboard | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated catalogue engine, JSON input workspace, authenticated save flow and unit tests added; CI pending |
| Profitability Summary | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated catalogue engine, JSON input workspace, authenticated save flow and unit tests added; CI pending |
| Exception & Alert Center | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated catalogue engine, JSON input workspace, authenticated save flow and unit tests added; CI pending |
| Weekly Owner Report | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated catalogue engine, JSON input workspace, authenticated save flow and unit tests added; CI pending |
| Business Health Score | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated catalogue engine, JSON input workspace, authenticated save flow and unit tests added; CI pending |

### 21. Growth & Strategy

| Catalogue tool | Engine dispatch evidence | Acceptance status |
|---|---|---|
| Annual Business Goal Planner | Exact engine/workspace workflow exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| Quarterly Review Template | Exact engine/workspace workflow exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| New Market/Location Scouting Checklist | Exact engine/workspace workflow exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| Menu Innovation Pipeline Tracker | Exact engine/workspace workflow exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| Competitor Benchmarking Sheet | Exact engine/workspace workflow exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| Customer Trend Analysis Template | Exact engine/workspace workflow exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| Revenue Growth Projection Model | Exact engine/workspace workflow exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| Cost Optimization Action Tracker | Exact engine/workspace workflow exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| Strategic Partnership Tracker | Exact engine/workspace workflow exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| Business Review & Pivot Checklist | Exact engine/workspace workflow exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |

### 22. Emergency & Crisis

| Catalogue tool | Engine dispatch evidence | Acceptance status |
|---|---|---|
| Emergency Contact List | Exact dispatcher case exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| Fire Safety Checklist | Exact dispatcher case exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| Power Failure Plan | Exact dispatcher case exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| Equipment Breakdown Log | Exact dispatcher case exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| Food Contamination Response | Exact dispatcher case exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| Staff Incident Report | Exact dispatcher case exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| Business Continuity Plan | Exact dispatcher case exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| Emergency Purchase Log | Exact dispatcher case exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| Crisis Communication Plan | Exact dispatcher case exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| Insurance Claim Tracker | Exact dispatcher case exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| Recovery Action Plan | Exact dispatcher case exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |

### 23. Virtual Brand / Ghost Kitchen

| Catalogue tool | Engine dispatch evidence | Acceptance status |
|---|---|---|
| Virtual Brand Register | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated catalogue engine, virtual brand workspace, authenticated save flow and unit tests added; CI pending |
| Brand Menu Matrix | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated catalogue engine, virtual brand workspace, authenticated save flow and unit tests added; CI pending |
| Shared Kitchen Allocation | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated catalogue engine, virtual brand workspace, authenticated save flow and unit tests added; CI pending |
| Brand-wise Sales | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated catalogue engine, virtual brand workspace, authenticated save flow and unit tests added; CI pending |
| Brand Profitability | Exact dispatcher case exists |  **Implemented — tests pending** — dedicated catalogue engine, virtual brand workspace, authenticated save flow and unit tests added; CI pending |

### 24. Tiffin & Subscription Business

| Catalogue tool | Engine dispatch evidence | Acceptance status |
|---|---|---|
| Subscription Plan Pricing Calculator | Exact dispatcher case exists | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Weekly/Monthly Meal Plan Cost Tracker | Exact dispatcher case exists | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Subscriber Database & Renewal Tracker | Exact dispatcher case exists | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Corporate Tie-up Contract Tracker | Exact dispatcher case exists | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Meal Plan Customization Sheet | Exact dispatcher case exists | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |

### 25. Smallware & Depreciation

| Catalogue tool | Engine dispatch evidence | Acceptance status |
|---|---|---|
| Crockery/Cutlery Breakage Tracker | Exact dispatcher case exists | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Smallware Replacement Cost Log | Exact dispatcher case exists | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Equipment Depreciation Schedule | Exact dispatcher case exists | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Asset Register (Kitchen Equipment) | Exact dispatcher case exists | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |

### 26. Recipe R&D

| Catalogue tool | Engine dispatch evidence | Acceptance status |
|---|---|---|
| New Recipe Trial Tracker | Exact dispatcher case exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| Taste Test Feedback Sheet | Exact dispatcher case exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| Ingredient Sourcing Feasibility Checker | Exact dispatcher case exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| R&D Cost vs ROI Calculator | Exact dispatcher case exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |

### 27. Music & Misc Compliance

| Catalogue tool | Engine dispatch evidence | Acceptance status |
|---|---|---|
| Music/PPL & Novex License Tracker | Exact dispatcher case exists | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Signage & Outdoor Ad License Tracker | Exact dispatcher case exists | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |
| Miscellaneous Local Body Compliance Checklist | Exact dispatcher case exists | **Not yet verified** — requires UI, validation, persistence, tenant-scope and test proof |

### 28. New Kitchen Launch Tracker

| Catalogue tool | Engine dispatch evidence | Acceptance status |
|---|---|---|
| Month-by-Month Cash Burn Rate Tracker (Month 1-6) | Exact dispatcher case exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| Break-even Countdown Dashboard | Exact dispatcher case exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |
| Early-stage Funding/Investor Tracker | Exact dispatcher case exists |  **Implemented — tests pending CI** — tool-specific engine and workspace forms; acceptance tests added |

## Platform-wide blockers already identified

- Frontend runtime still imports `better-sqlite3` and creates `./storage/foodops.sqlite`; this is not shared durable storage on Vercel serverless.
- The main branch backend contains a health function and a minimal local HTTP server; the health endpoint is the only Vercel function evidenced on main. It must be confirmed against the PostgreSQL foundation PR before API cutover.
- The current generic ToolWorkspace intentionally disables entries outside its limited supported list. The central engine dispatcher has more cases than the generic UI allowlist; those are not automatically user-runnable.
- Draft PR #4 contains a PostgreSQL migration foundation, but its own release notes state that 13 frontend SQLite business API handlers and server-component SQLite access remain unmigrated, normalized domain migration is incomplete, and no staging reconciliation/cutover has been completed.
- Do not enable production traffic or claim all 324 tools are complete until all rows have evidence and the migration/release gates pass.

## Completion tracking

Update a row only with links to the implementation, tests and API/persistence evidence. Use these states consistently: `Not started`, `In progress`, `Implemented — tests pending`, `Verified in CI`, `Accepted in staging`, `Released`. Never use `Complete` based solely on a UI or dispatcher entry.
