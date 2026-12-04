import { expect, test, type Page } from '@playwright/test';
import { useFakeGoogle } from './fakeGoogle.js';

async function createBudget(page: Page) {
  await page.goto('./');
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await page.getByRole('button', { name: 'Start a new budget' }).click();
  await page.getByRole('textbox', { name: /Paycheck amount/ }).fill('3200');
  await page.getByRole('button', { name: 'Create our budget' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'This paycheck' })).toBeAttached();
}

const billsSection = (page: Page) => page.getByRole('region', { name: 'Bills' });

test('a monthly bill fills in upcoming pay periods and stays there offline', async ({
  page,
  context,
}) => {
  await page.clock.setFixedTime(new Date('2026-12-05T10:00:00'));
  await useFakeGoogle(page);
  await createBudget(page);

  await page.goto('./#/bills');
  await page.getByRole('button', { name: 'Add bill' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('textbox', { name: 'Name' }).fill('Internet');
  await sheet.getByRole('textbox', { name: 'Amount' }).fill('75');
  await sheet.getByRole('button', { name: 'Add bill' }).click();
  await expect(page.getByText('Monthly on the 5th')).toBeVisible();

  await page.goto('./#/paycheck');
  const next = page.getByRole('button', { name: 'Next pay period' });
  // Pay periods start Dec 18 and are 2 weeks long, so Jan 5, Feb 5, and Mar 5 land in every other one.
  const expected = [false, true, false, true, false, true];
  for (const [index, hasBill] of expected.entries()) {
    if (index > 0) await next.click();
    const row = billsSection(page).getByText('Internet');
    await (hasBill ? expect(row).toBeVisible() : expect(row).toHaveCount(0));
  }

  await page.evaluate('navigator.serviceWorker.ready.then(() => true)');
  await context.setOffline(true);
  await page.reload();
  await next.click();
  await expect(billsSection(page).getByText('Internet')).toBeVisible();
});
