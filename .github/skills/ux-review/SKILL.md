---
name: ux-review
description: Step-by-step review of a user flow before building it in Budget Buddy. Use for complex flows (3+ steps), new pages, or when a flow feels slow.
---

# UX flow review

## When to use

Before building any flow with several steps, and when the user says something feels slow or confusing.

## Steps

1. **List every step** the user takes, starting from where they are (e.g. "on the Paycheck tab").
2. **Review the list on its own:**
   - Can any step be removed, combined, or done automatically (smart default, pre-fill, remembered choice)?
   - Are the steps in the most logical order?
   - Is the most common path the shortest? (One-handed, phone, in a hurry.)
   - Is there a completely different way to reach the goal?
   - Does it respect our brand: calm, friendly, non-presumptuous (suggest, don't decide)?
3. **Check states:** loading, empty, error, offline, and "Needs your choice" (conflict).
4. **Share the simplified flow** with the user before building.
5. Optionally use outside skills for advice: `impeccable`, `ui-ux-pro-max`, `better-interface`, `interface-review`.

## Example

Before: Paycheck → tap bill → tap Edit → toggle Paid → Save → Back (6 steps).
After: Paycheck → tap the round check on the bill (1 step). Estimated bills open a small sheet with the amount pre-filled (2 steps).
