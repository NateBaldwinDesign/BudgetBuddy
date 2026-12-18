# 0058. Unfinished items carry forward to the current paycheck

- Status: accepted
- Date: 2026-12-18

## Decision

- The current paycheck's **Still to do** list includes every unfinished item from earlier
  paychecks — unpaid bills, money not received, savings and set-asides not transferred — each
  labeled "From Dec 4 paycheck". It stays there until it's marked done or cancelled.
- Opening one keeps you on the current paycheck; its sheet still edits the original paycheck.
- The money stays counted on the paycheck it was set aside from, so that paycheck doesn't change
  (0057). The "Unfinished items from earlier paychecks" button and sheet are gone.

## Why

Nate set money aside for savings on one paycheck, hadn't moved it yet, and needed to see that
on the next paycheck instead of digging through a hidden list.

## Options rejected

- **A separate "From earlier paychecks" group:** splits one to-do list into two.
