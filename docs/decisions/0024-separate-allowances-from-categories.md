# 0024 – Allowances are separate from categories

**Decision:** Categories and allowances are two different things.

- **Categories** are labels (e.g. "Car", "Credit cards"). Bills and debts must have one; allowances may have one. Managed on More → Categories.
- **Allowances** are spending buckets (e.g. "Groceries", "Card paydown") with their own name, optional category, usual amount per paycheck, and Flexible setting. Purchases and spending limits point at an allowance (`allowanceId`), never at a category. Managed on the Allowances page.

**Why:** Editing categories was really editing allowances, so a debt and an allowance couldn't share a label like "Credit cards" without becoming a spending bucket. Nate asked for them to be independent.

**Details:**

- `SCHEMA_VERSION` 4. New `Allowances` sheet tab (created if missing). `flexible` moved from categories to allowances.
- Upgrade: each old category that had a usual amount, purchases, or Flexible turned on becomes an allowance with the **same ID and name**, tagged with that category. Reusing the ID keeps existing purchase and limit rows pointing at the right place, and two devices upgrading produce the same rows.
- Purchases and Spending Limits read the old "Category ID" column when "Allowance ID" is missing, and gain read-only helper columns ("Allowance", "Category") for people reading the sheet.
- An older copy of the app can't read new purchase or limit rows; the installed app updates itself.

**Supersedes:** the parts of 0019 and 0021 that put usual amounts and Flexible on categories.

**Rejected alternative:** Keep one list with a "this is an allowance" switch — still mixes labels with spending buckets, and an allowance couldn't be labeled with a category.

## Update: categories are for bills only

Nate found categories confusing across bills, debts, and allowances, so now:

- **Bills** (and planned expenses) are the only things that ask for a category.
- **Debts** no longer ask. New debts quietly use a built-in "Debts" category, which is archived so it never shows in the bill category menu. Existing debts keep theirs. The Debts page has no Category filter.
- **Allowances** no longer show or ask for a category. The sheet's Category column stays (unused) so there's no schema change.
- **"Make it an allowance"** on a planned expense now asks which allowance to add it to, or makes a new one named after the expense, instead of matching by category.
- **Categories page** has an "Archive unused categories" button (after a confirmation) that archives categories no bill uses. They can be restored.
- New spreadsheets no longer start with Credit cards, Groceries, Gas, Household needs, or Savings (those are debts, allowances, or savings goals now).

**Rejected alternative:** Separate category lists for bills and spending. It adds a second list to manage when allowances already group spending.
