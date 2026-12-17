# 0046 – One purchase can be split across allowances and mini budget lines

**Decision:** The purchase form has a **Split this purchase** button. Each part picks what it's for (an allowance, a mini budget line or "Not planned yet", or Unassigned) and an amount; the **last part gets what's left** of the total, so the parts always add up. Parts can be added or removed, and **Don't split** goes back to a single allowance.

**Data:** Each part is saved as its own normal purchase row, with the same date, merchant, and note. The parts share a `splitId` (schema version 14, sheet column **Split ID** at the end of the Purchases tab; empty = not split). Because the parts are normal rows, every allowance total, mini budget, and sheet formula keeps working unchanged.

**Showing it:** The Spending tab shows a split purchase once, with its total and "Split N ways"; tapping it opens all the parts together. Deleting it deletes every part. The bank check (0045) compares a split purchase's total, since the bank sees one charge.

**Allocation layout:** The line picker groups allowances and each mini budget under named headings. Mini-budget options show only "Group · Line" (or "Not planned yet"), without repeating the budget name. In the form, adjacent parts from the same mini budget share a heading; the heading repeats if another allowance separates them. Parts are never reordered, since the last part receives the remainder. The picker wraps long names beside a compact amount field when there is room; narrow layouts stack the fields. These are presentation changes only.

**Rejected alternative:** Storing all parts in one row (e.g. a list of parts in one cell). The sheet would be hard to read and edit by hand, and every total in the app and sheet would need to learn to read it.
