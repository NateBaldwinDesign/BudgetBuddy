import { expect, test, type Page } from '@playwright/test';
import { useFakeGoogle } from './fakeGoogle.js';

async function createBudget(page: Page) {
  await page.goto('./');
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await page.getByRole('button', { name: 'Start a new budget' }).click();
  await page.getByRole('textbox', { name: /Paycheck amount/ }).fill('3200.00');
  await page.getByRole('button', { name: 'Create our budget' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'This paycheck' })).toBeAttached();
}

async function addMonthlyBill(page: Page, name: string, amount: string) {
  await page.getByRole('button', { name: 'Add bill' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('textbox', { name: 'Name' }).fill(name);
  await sheet.getByRole('textbox', { name: 'Amount' }).fill(amount);
  await sheet.getByRole('button', { name: 'Add bill' }).click();
  await expect(sheet).toHaveCount(0);
}

const billsSection = (page: Page) => page.getByRole('region', { name: 'Bills' });

test('we review a bill balance suggestion, skip one change, and apply the rest', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2026-12-05T10:00:00'));
  await useFakeGoogle(page);
  await createBudget(page);

  // The first paycheck is Dec 18. Both bills are due Jan 5, so the Jan 1 paycheck carries them all.
  await page.goto('./#/bills');
  await addMonthlyBill(page, 'Mortgage', '1500.00');
  await addMonthlyBill(page, 'Phone', '100.00');

  await page.getByRole('button', { name: 'Balance my bills' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Balance my bills' })).toBeVisible();
  const moves = page.getByRole('region', { name: 'Suggested changes' }).getByRole('checkbox');
  await expect(moves.first()).toBeChecked();
  const count = await moves.count();
  const firstName = (
    (await moves.first().getAttribute('aria-label')) ??
    (await moves.first().evaluate((input) => input.closest('label')?.textContent ?? ''))
  ).split(' · ')[0];
  for (let index = 1; index < count; index += 1) await moves.nth(index).uncheck({ force: true });
  await page.getByRole('button', { name: 'Apply 1 change' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Moved 1 bill' })).toBeVisible();

  await page.goto('./#/paycheck');
  await expect(page.getByText('Dec 18 – Dec 31')).toBeVisible();
  await expect(billsSection(page).getByText(firstName ?? '', { exact: true })).toBeVisible();
});
