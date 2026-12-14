# 0044 – Purchases have an optional "Where" (merchant) with suggestions

**Decision:** Purchases get an optional **merchant** field, shown as "Where (optional)" in the purchase form. After 3 letters, it suggests merchants used before (matching anywhere in the name, ignoring capitals; names that start with the typed text come first). A new name is simply typed in. In purchase lists, the merchant is the main text; the note shows underneath only when it says something different.

**Data:** Schema version 13 adds `merchant` to purchases (sheet column **Merchant**, at the end of the Purchases tab). The merchant list is not stored; it's built from past purchases (`listMerchants`), most used first, keeping the newest spelling.

**Existing notes:** Before this, people typed the store into Note. After the first sync on each device, `copyNotesToMerchants` copies each purchase's note into an empty merchant once (a localStorage flag stops it repeating). It saves through the normal outbox, so it reaches the sheet. Notes are kept.

**Rejected alternative:** A separate Merchants tab. It adds a list to manage and keep in sync for little benefit, since every merchant already appears on a purchase.
