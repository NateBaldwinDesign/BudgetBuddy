# 0045 – Check against the bank with a downloaded file (no bank connection)

**Decision:** More → **Check against the bank** reads a Chase checking activity file (the Spreadsheet/CSV from Download account activity) and compares it with the app. It shows four groups: in the bank but not in the app, possible matches (e.g. a bill not marked paid, or the amount differs), counted in the app but not in the bank yet, and matched (collapsed). Transfers between our own accounts are left out. Buttons open the usual sheets filled in from the bank row: **Add purchase**, **Mark paid** / **Fix amount** for bills, and **Mark received** / **Fix amount** for income. Nothing changes until the person saves.

**Security:** The file is read in the browser and kept only in memory while the page is open. It isn't saved to IndexedDB, the sheet, or anywhere else, and nothing is uploaded. Descriptions are cleaned (`cleanBankDescription`), which drops long numbers such as reference IDs and account endings. No logins, tokens, or third-party services are involved, and it's free.

**Matching (`matchBankToApp`):** Exact amount within a date window first (purchases 5 days before to 1 day after posting; bills 5 before to 3 after; income ±3 days), closest date wins. Then bills and income with the same amount, a shared word, or (income only) within 10% of the expected amount become possible matches. Only items counted in the app (purchases, paid bills, received income) count as matched. There is no single "difference" number (see 0031/0038).

**Rejected alternatives:** Plaid (needs a server we'd have to run and watch), SimpleFIN ($15/yr, and its secret access link would have to live in the browser), Tiller ($99/yr). A downloaded file needs none of that. Pending charges aren't in Chase's file; the "not in the bank yet" group covers that gap.

**Limits:** Chase checking only. Credit card files are recognized and politely refused.

## Update: rounded purchases and readable merchant names

- Keep merchant text when a bank reference number is attached to it, such as
  `Walmart` followed immediately by digits. Still remove the reference digits,
  phone numbers, and account-like numbers; never save the raw bank description.
- Exact matches keep priority. Purchases with matching merchant words, within the
  existing date window and at most $1 apart, appear as **possible matches**, not
  missing purchases. The closest date wins, then name similarity, then the
  closest amount. Each app purchase is suggested at most once.
- Show the app's merchant, purchase date, and amount alongside the bank's posting
  date, amount, and difference.
- **Review match** reuses the purchase editor with the bank amount proposed. The
  existing ID, purchase date, merchant, note, and allowance stay in place. Nothing
  changes until Save; Cancel leaves the purchase untouched. **Add separate
  purchase** remains available when the suggestion is not the same charge.
- Compare split purchases by their total and edit their existing parts together.
  When proposing a new total, the existing split editor puts the difference in
  the last part and lets the person adjust it before saving.

**Rejected alternative:** Automatically matching or changing near amounts could
hide a separate charge or alter the budget without permission. A matching amount
alone is not enough for a rounded-purchase suggestion.
