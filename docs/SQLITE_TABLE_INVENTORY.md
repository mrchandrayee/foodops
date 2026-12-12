# SQLite to Neon migration inventory

Generated from the checked-in SQLite DDL in `frontend/lib/db.ts` and `frontend/lib/customer-db.ts`.

The source currently declares 68 tables:

- `cash_count_lines`
- `cashbook_entries`
- `crm_complaints`
- `crm_customers`
- `crm_feedback`
- `crm_loyalty_ledger`
- `crm_marketing_spend`
- `crm_offers`
- `crm_visits`
- `daily_cash_closings`
- `finance_expenses`
- `food_safety_checklist_runs`
- `food_safety_checklist_templates`
- `food_safety_corrective_actions`
- `food_safety_logs`
- `fssai_documents`
- `fssai_licenses`
- `goods_receipt_lines`
- `goods_receipts`
- `gst_transactions`
- `inventory_batches`
- `inventory_items`
- `inventory_movements`
- `kitchen_tickets`
- `market_prices`
- `menu_items`
- `organization_members`
- `organizations`
- `outlet_members`
- `outlets`
- `platform_order_entries`
- `platform_payout_batches`
- `pos_audit_events`
- `procurement_requisition_lines`
- `procurement_requisitions`
- `purchase_order_lines`
- `purchase_orders`
- `purchase_return_lines`
- `purchase_returns`
- `recipe_lines`
- `recipes`
- `records`
- `sales_order_lines`
- `sales_order_stock_allocations`
- `sales_orders`
- `sales_payments`
- `sales_reconciliations`
- `sales_refunds`
- `sessions`
- `staff_advances`
- `staff_attendance`
- `staff_leave_requests`
- `staff_members`
- `staff_payroll_runs`
- `staff_shifts`
- `suppliers`
- `tax_invoice_lines`
- `tax_invoices`
- `tax_profiles`
- `users`
- `vendor_alternates`
- `vendor_contracts`
- `vendor_negotiations`
- `vendor_payables`
- `vendor_quotes`
- `vendor_scorecards`
- `workspace_audit_logs`
- `workspace_invitations`

## Safety protocol

- This inventory is not a claim that production rows have been exported or imported.
- Run against a verified SQLite backup only.
- Keep all source IDs and JSON values intact in the initial staging export.
- Preserve original SQLite backups and record export checksums.
- Import into staging first. Reconcile row counts, foreign keys, monetary totals and outlet/tenant ownership before any cutover.
- Resolve ambiguous or legacy records explicitly; do not silently assign ownership.
- Only remove SQLite code after every API handler, test and background operation has moved to PostgreSQL.
