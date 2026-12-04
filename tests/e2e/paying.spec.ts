import { expect, test } from '@playwright/test';
import { useFakeGoogle, type FakeSheet } from './fakeGoogle.js';

/** Reads one cell of the "Scheduled Bills" tab, by column header, for the row with this name. */
function scheduledBillCell(sheet: FakeSheet, name: string, header: string): unknown {
  const [headers = []] = sheet.tabs.get('Scheduled Bills') ?? [];
  const row = sheet
    .rows('Scheduled Bills')
    .find((cells) => cells[headers.indexOf('Name')] === name);
  return row?.[headers.indexOf(header)];
}

test('marking a bill paid offline saves to the sheet once back online', async ({
  page,
  context,
}) => {
  await page.clock.setFixedTime(new Date('2026-12-05T10:00:00'));
  const sheet = await useFakeGoogle(page);
  await page.goto('./');
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await page.getByRole('button', { name: 'Start a new budget' }).click();
  await page.getByRole('textbox', { name: /Paycheck amount/ }).fill('3200');
  await page.getByRole('button', { name: 'Create our budget' }).click();
  await expect(page.getByRole('status').getByText('Saved')).toBeVisible();

  await page.goto('./#/bills');
  await page.getByRole('button', { name: 'Add bill' }).click();
  const form = page.getByRole('dialog');
  await form.getByRole('textbox', { name: 'Name' }).fill('Internet');
  await form.getByRole('textbox', { name: 'Amount' }).fill('75');
  await form.getByRole('button', { name: 'Add bill' }).click();

  // The first pay period starts Dec 18; the Jan 5 bill lands in the next one.
  await page.goto('./#/paycheck');
  await page.getByRole('button', { name: 'Next pay period' }).click();
  await expect.poll(() => scheduledBillCell(sheet, 'Internet', 'Paid?')).toBe(false);

  await context.setOffline(true);
  await page.getByRole('checkbox', { name: 'Mark Internet paid' }).check({ force: true });
  await expect(page.getByRole('status').getByText('Waiting to sync')).toBeVisible();

  await context.setOffline(false);
  await expect(page.getByRole('status').getByText('Saved')).toBeVisible();
  await expect.poll(() => scheduledBillCell(sheet, 'Internet', 'Paid?')).toBe(true);

  await page.getByRole('radio', { name: 'Paid 1' }).click();
  await expect(page.getByRole('region', { name: 'Bills' }).getByText('Internet')).toBeVisible();
});
