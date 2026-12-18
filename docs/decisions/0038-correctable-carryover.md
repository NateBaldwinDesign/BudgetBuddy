# 0038 – "From last paycheck" you can correct

**Decision:** Each paycheck's summary shows a **From last paycheck** line right under Money in. We estimate it, and either of us can type the real amount instead. The "Extra $ you can budget" bank check (0031) is gone.

**Details:**

- Our estimate is what was left in the paycheck before: money in, plus what it carried in, minus bills and spending. A finished paycheck keeps the same formula it used while running (see [0057](0057-frozen-finished-paychecks.md); it used to count real purchases instead).
- At the end of a paycheck: **Roll over** carries the leftover into this line; **Save it** and **Leave it** carry $0. If nobody has decided yet, we assume it rolls over.
- A typed amount wins and later paychecks build on it, so one fix corrects the chain. "Use our estimate" goes back to the calculated number.
- Stored as `carryoverCents` on the pay period (schema version 7), column **From Last Paycheck (Corrected)** — empty means "use our estimate".
- Old "Left over" money-in entries made by earlier roll-overs still count; that paycheck skips the estimate so it isn't counted twice. Typing an amount removes the old entry.
- The "Count in the bank check" switch on **Where our money is** was removed. The sheet column stays so old sheets still read.
- The "Some paychecks are uneven" alert is one line with **Review** and a hide button. Hiding asks first, then stays hidden until the next paycheck starts (saved on this device). **More › Balance my bills** opens balancing any time.

**Rejected alternative:** Keeping the bank check and adding a carryover beside it — two different "extra money" numbers would still feel like a black box.
