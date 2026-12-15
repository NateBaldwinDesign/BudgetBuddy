import { expect, test } from '@playwright/test';
import { useFakeGoogle } from './fakeGoogle.js';

test('we plan Christmas as a mini budget, fund it, and log a gift to a line', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-05T10:00:00'));
  await useFakeGoogle(page);
  await page.goto('./');
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await page.getByRole('button', { name: 'Start a new budget' }).click();
  await page.getByRole('textbox', { name: /Paycheck amount/ }).fill('3200.00');
  await page.getByRole('button', { name: 'Create our budget' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'This paycheck' })).toBeAttached();

  // Create the mini budget.
  await page.goto('./#/allowances');
  await page.getByRole('button', { name: 'Add an allowance' }).click();
  const addSheet = page.getByRole('dialog', { name: 'Add an allowance' });
  await addSheet.getByText('Mini budget', { exact: true }).click();
  await addSheet.getByRole('textbox', { name: 'Name' }).fill('Christmas');
  await addSheet.getByLabel('Start date').fill('2026-12-01');
  await addSheet.getByLabel(/End date/).fill('2026-12-24');
  await addSheet.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Christmas' })).toBeVisible();

  // Plan: one group with one line.
  await page.getByRole('button', { name: 'Add a group' }).click();
  const groupSheet = page.getByRole('dialog', { name: 'Add a group' });
  await groupSheet.getByRole('textbox', { name: 'Name' }).fill('Kids');
  await groupSheet.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('button', { name: 'Add a line to Kids' }).click();
  const lineSheet = page.getByRole('dialog');
  await lineSheet.getByRole('textbox', { name: 'Name' }).fill('Ava');
  await lineSheet.getByRole('button', { name: 'Save' }).click();
  const planned = page.getByRole('textbox', { name: 'Ava planned' });
  await planned.fill('100.00');
  await planned.blur();

  // Money in from this paycheck.
  await page.getByRole('button', { name: 'Add money' }).click();
  const moneySheet = page.getByRole('dialog', { name: 'Add money' });
  await moneySheet.getByRole('button', { name: /Paycheck/ }).click();
  await page.getByRole('option', { name: /Dec 18 paycheck/ }).click();
  await moneySheet.getByRole('textbox', { name: 'Amount' }).fill('150.00');
  await moneySheet.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('list', { name: 'Money in' })).toContainText('$150.00');

  // Log a gift to Ava from the paycheck's Add menu (paychecks start Dec 18).
  await page.goto('./#/paycheck/allowances');
  await page.getByRole('button', { name: 'Add' }).click();
  await page.getByRole('menuitem', { name: 'Purchase' }).click();
  const purchaseSheet = page.getByRole('dialog', { name: 'Log a purchase' });
  await purchaseSheet.getByRole('textbox', { name: 'Amount' }).fill('40.00');
  await purchaseSheet.getByLabel('Date').fill('2026-12-19');
  await purchaseSheet.getByText('Christmas', { exact: true }).click();
  await purchaseSheet.getByRole('button', { name: /What’s it for\?/ }).click();
  await page.getByRole('option', { name: 'Kids · Ava' }).click();
  await purchaseSheet.getByRole('button', { name: 'Save purchase' }).click();
  await expect(purchaseSheet).toHaveCount(0);

  // The gift counts on the mini budget, and the simple view shows it.
  await page.getByRole('button', { name: 'Open Christmas' }).click();
  await page.getByRole('tab', { name: 'Simple view' }).click();
  const kids = page.getByRole('region', { name: 'Kids' });
  await expect(kids.getByText('$40.00 spent of $100.00').first()).toBeVisible();
  await page.reload();
  await page.getByRole('tab', { name: 'Simple view' }).click();
  await expect(page.getByRole('region', { name: 'Totals' })).toContainText('$110.00');
});
