# 0039 – Money fields fill in from the cents

**Decision:** Every dollar amount box works like a banking app: digits fill in from the right, so typing "452" shows 4.52 and "1" shows 0.01. There's no need to type a decimal point.

**Details:**

- One shared field (`MoneyField`) is used for all amounts, so the change applies everywhere.
- Phones show the number pad. Typed periods, commas, and "$" are ignored, so "12.50" still means $12.50.
- Backspace removes the last digit; removing the last one empties the box.
- Where an amount can be below zero (balances, "From last paycheck"), a **Make negative / Make positive** button flips the sign, because phone number pads have no minus key. A typed "-" also works.

**Rejected alternative:** Keeping free typing with a decimal point — it needs the full keyboard or the decimal pad, and whole numbers like "75" were easy to mistype.
