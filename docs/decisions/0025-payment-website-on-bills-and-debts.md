# 0025 – Payment website on bills and debts

**Decision:** Bills and debts can save an optional payment website (`paymentUrl`). The Paycheck page's bill details show a "Pay online" link that opens it in a new tab.

**Why:** Nate wants to jump straight from a paycheck's bill to where it's paid.

**Details:**

- `SCHEMA_VERSION` 5. Upgrade gives existing bills and debts an empty link. New "Payment Website" column at the end of the Bills and Debts tabs (added to existing sheets automatically).
- Typed text is cleaned up: `https://` is added when missing. Only `http`/`https` addresses with a real domain are accepted, so a saved link can never run a script. Links edited by hand in the sheet are checked again before showing.
- The field only holds the address. Its hint says never to add a password, keeping with the "no logins" rule.

**Rejected alternative:** A link button on every bill row — more clutter on the busiest screen; the details sheet is one tap away.
