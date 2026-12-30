# Frontend User Manual — User Guide (Module by Module)

This guide is written for users (product owners, managers, and operators). It explains how to perform common tasks in each part of the application. No technical steps, no code — just what to do in plain language.
This version follows the application navigation order (the same order shown in the sidebar). Each section explains, in plain language, what users typically do there and how to do it.
The full illustrated manual (with screenshots) is `ERP_User_Manual.pdf` in the project root; its source is in `user-manual/`.

Keyboard shortcuts (work on every page)

| Keys | What it does | Where |
|---|---|---|
| Alt + F2 | Create – opens the page's Create / New / Add form (e.g. Create Purchase Order, New Sale, Add Agency, Add Product, New Inward Transaction, Create Blending, New Journal) | Any list page with a Create / New / Add button. Does nothing on create/edit forms. |
| F2 | Change time period – opens the Date range window with the page's current start and end dates; change them and click Apply (the page's own Apply is pressed for you). Esc closes it. | Any page with a start/end date filter: Transactions, Journal, Activity Log, Financial and Product ledgers, and the reports (AP/AR, Balance Sheet, Profit & Loss, GSTR-1, GST Suspense Log, GST Ledger, Inventory, Trial Balance). |

On some laptops press Fn together with the key (Fn + F2, Fn + Alt + F2).

1. Dashboard
- What you do: See a quick summary of sales, stock alerts, and outstanding items.
- How to: Open Dashboard for an at-a-glance view; click any widget to drill into details.

2. Data Import
- What you do: Import all your Tally data from one page, step by step — Products, Agencies, Purchases, Sales, Transactions, Debit/Credit Notes and Journals. Run every step in one go, or import only the ones you need.
- How to:
  1. Click Data Import in the left menu (just below Dashboard).
  2. On each step, click "Choose an .xlsx or .xls file" and pick the Tally export shown next to "File:". Transactions and Journals both read the Tally journal format — if one file holds both, attach it to one step and click "Use the same file" on the other.
  3. All steps are ticked. Untick the ones you don't want, or use Select all / Clear.
  4. Click Start Import. The ticked steps run one after another in this window, each with a progress bar and Imported / Failed / Skipped / Total counts. Run status on the right shows overall progress.
  5. To import one thing only, click "Import only this" on that step.
  6. If the server rejects a file, the run pauses on that step — click Retry, Skip and continue, or Stop.
  7. When a step finishes it shows Completed or Completed with failures. Click "Show failed rows" to see why rows failed. Failed Purchase, Sale, Transaction and Journal rows also download as an Excel error report.
  8. Cancel stops the run (rows already processed stay imported). Reset clears all files and results.

Steps and the file each one needs (Excel .xlsx / .xls, max 20 MB):

| Step | File to upload | What it creates |
|---|---|---|
| 1. Product Master | Tally Stock Summary | Products and opening stock |
| 2. Agencies | Tally Sundry Debtors / Sundry Creditors | Vendors and clients with opening balances (existing agencies are updated) |
| 3. Purchase Register | Tally Purchase Register | Purchase invoices |
| 4. Sale Register | Tally Sales Register | Sales invoices |
| 5. Transactions | Tally Journal Register / Day Book | Payment, receipt and invoice-linked vouchers only |
| 6. Debit / Credit Notes | Note register (Date, Particular, Voucher Type, Voucher No., Debit, Credit, Path) | Inward and outward notes linked to approved purchase / sale invoices; existing notes are skipped |
| 7. Journals | From the Trial Balance report in Tally, for each head export all the vouchers in the sample journal format | Journal vouchers only (invoice vouchers are skipped) |

Journals file from Tally
- From the Trial Balance report in Tally, for each head export all the vouchers in the sample journal format.
- In Tally: open the Trial Balance, open a head, press E: Export, set File Format to Excel (Spreadsheet), then click E: Export. Repeat for each head.
- The exported sheet has the columns Sr.No, Date, Voucher Number, Journal Group, Sub Group, Sub Group2, Sub Group3, Journal Name / Type, Ledger / Account Name, Debit Amount, Credit Amount and Narration.

![Tally voucher export in the sample journal format](docs/images/tally-journal-export.png)

Tips
- The first time, run the steps in order — purchases and sales need products and agencies; notes need approved purchase and sale invoices.
- Opening balances (Tally Trial Balance) are not on this page: import them from Journal → Journals tab → Import Opening Balances, after Agencies and before Purchases.
- Keep the window open until Run status shows "Run finished".
- The import buttons on the module pages (Import Products, Import Agencies, Import Purchase Register, etc.) still work as before.

3. Branch Management
- What you do: Add or update branch locations and contact info.
- How to: Open Branch Management, choose Add or Edit, enter branch details, then Save.

4. User Management
- What you do: Create and manage user accounts.
- How to: Open User Management, add a new user, assign a role and branch if needed, then Save.

5. Access Control
- What you do: Manage roles and permissions for users.
- How to: Open Access Control to view or update role definitions and assign them to users.

6. Agency Management
- What you do: Manage external partners or agencies and their commissions.
- How to: Open Agency Management, add agency details, assign customers or commissions, then Save.

7. Product Management
- What you do: Add, update, and review products and pricing.
- How to: Open Product Management, choose Add or Edit, follow the prompts to enter product information, then Save. Use product list to check stock and pricing.

Product details and descriptions
- Product description: Use this area to explain the product's key features (size, capacity, material, color, packaging). Write it as you would like customers and colleagues to read it on an invoice or product list — clear, concise, and with any special handling or storage notes.
- Category & Unit: Classify products so they appear in the right lists and reports. Choose the unit that matches how you count the item (piece, kg, litre).
- Price and Stock: Enter the usual selling price and maintain stock so reorder alerts work correctly.


8. Manufacturing
- What you do: Blend materials into a product (Blending tab) or run a timed distillation (Distillation tab).
- Blending: Create Blending (Alt + F2) → Branch, add materials and batch quantities, output product, overhead → Create Draft. Approve from Pending Approvals to consume the input batches and create the output batch.
- Distillation: Create Distillation → Branch, Processing time (minutes), output product, add materials (FIFO) → Start Distillation. Input stock is deducted at start. When the countdown shows Ready, Approve (output quantity, price, overhead ledgers) or Terminate / Reject and record wastage.

9. Purchase & Sales
- What you do: Quick access to both purchase and sales flows (create orders and invoices).
- How to: Use Purchase & Sales as a starting point to create orders or invoices—follow the guided steps on screen and Save or Issue when done.

10. Purchase Order
- What you do: Create and manage purchase orders to suppliers, for stock items (Inventory) or fixed assets (Asset).
- How to: Create Purchase Order (Alt + F2) → Branch, Vendor, Order type, items with Qty, Unit, Price and GST % (or asset lines with sub group) → Create Purchase Order. Approve from Pending Purchase Orders; Preview / Download PDF after approval.

10a. Sales Order
- What you do: Raise a customer sales order and get it approved before invoicing.
- How to: Create Sales Order (Alt + F2) → Branch, Customer, Order type, items → Create Sales Order. Approve from Pending Sales Orders. Then create the invoice in Purchase & Sales → Sales → New Sale by selecting the approved Sales Order.

11. Credit/Debit Notes
- What you do: Issue or record credit and debit notes related to invoices.
- How to: Open Credit/Debit Notes, link to the original invoice, specify reason, then Save and notify the counterparty.

12. Transactions
- What you do: View and create financial transactions (payments, receipts, adjustments).
- How to: Open Transactions to record a payment or receipt (New Inward / Outward Transaction, Alt + F2) and link it to the appropriate invoice or supplier. Authenticate from Pending Queue.
- Advances: Transactions → Advances → New Advance Payment (vendor; Purchase Order optional) or New Advance Receipt (customer; approved Sales Order required). Tick "Apply advance payment / receipt" on the purchase or sales invoice; the advance is adjusted when the invoice is approved.

13. Inventory Management
- What you do: Receive stock, transfer items, and make adjustments.
- How to: Open Inventory Management, choose Receive, Transfer, or Adjust, follow prompts to record quantities and reasons, then Confirm.

13a. Group
- What you do: Manage primary and secondary accounting groups.
- How to: Open Group → Add Group (Alt + F2) → Name, Level (Primary / Secondary), Type or Primary Group → Create Group.

14. Ledger
- What you do: Review financial and product-ledger records, and create ledgers.
- How to: Open Ledger to view Product Ledger or Financial Ledger. Use filters and date ranges (F2) to narrow results. Ledger → Ledger Creation → Add Ledger → Ledger Name, Group, TDS / TCS applicable → Create Ledger.

15. Journal
- What you do: Create or review journal entries for accounting adjustments.
- How to: Open Journal to add manual entries or review past journal activity.
- Import journals: From the Trial Balance report in Tally, for each head export all the vouchers in the sample journal format (Export → File Format: Excel (Spreadsheet)). Then upload the file from Journal → Journals tab → Import Register, or from Data Import step 7 (see "Journals file from Tally" in section 2).

15a. Activity Log
- What you do: Review who did what across the ERP (logins, creations, approvals, imports, exports).
- How to: Open Activity Log, filter by module, operation, status, branch, user and dates (F2), then Export to Excel or CSV.

16. Reports
- What you do: Run business reports such as outstanding balances, day books, GST, inventory, and trial balance.
- How to: Open Reports, pick the report you need (AP/AR, Branch Day Book, GSTR-1, GST Suspense, GST Ledger, Inventory, Trial Balance), choose date range and filters, then Generate and Export.

17. Settings
- What you do: Update company-wide settings like company information, taxes, and invoice preferences.
- How to: Open Settings, update details, then Save. Changes will apply to future documents.

Settings — important fields and what they control
When editing Settings you will see labeled entries that control how the system behaves. Below are common names you will encounter and what they do:

- `Company Name` and `Address`: Appear on invoices, purchase orders, and official documents. Keep the legal company name here.
- `Tax ID` / `GSTIN`: Enter your tax identifier so invoices show correct tax registration details.
- `Invoice Number Format`: Controls how invoice numbers are generated (e.g., prefix, date, sequential number). Choose a format that matches your accounting practices.
- `Default Tax Rates`: Set the common tax percentages your products use so taxes are applied automatically on new documents.
- `Currency` and `Decimal Places`: Set the default currency and how many decimals to show on amounts.
- `Enable Inventory Tracking`: Turn on to make stock levels decrease when sales are issued and increase when goods are received.
- `Batch / Lot Tracking` and `Serial Numbering`: Enable if your products require batch numbers or serial tracking — useful for warranties or recalls.
- `Default Payment Terms`: Set default credit days (e.g., 30 days) to prefill new invoices and purchase orders.
- `Email Settings` (Sender Address): Configure the company email address used when sending invoices or notifications.
- `Rounding Preferences`: Control how totals are rounded on invoices (round per line, round final total, etc.).

Tip: When you change a setting, check a sample invoice or purchase order to confirm the change appears as expected.

General tips
- Double-check entries before saving.
- Attach supporting documents where available (invoices, challans, photos).
- Use the Dashboard and Reports to confirm outcomes after large operations.

Next steps
- I can produce printable one-page checklists for any of these modules. Tell me which modules to create first.
