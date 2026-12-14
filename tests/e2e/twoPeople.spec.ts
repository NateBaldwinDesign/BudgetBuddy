import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { FakeSheet, reconnect, useConnectedBudget, useFakeGoogle } from './fakeGoogle.js';

const NOW = new Date('2026-12-05T10:00:00');
const billRow = (sheet: FakeSheet) => sheet.rows('Bills')[0] ?? [];

async function openBill(page: Page, name: string) {
  await page.goto('./#/bills');
  await page
    .getByRole('button', { name: new RegExp(name) })
    .first()
    .click();
  return page.getByRole('dialog', { name: 'Edit bill' });
}

async function editOffline(
  context: BrowserContext,
  page: Page,
  billName: string,
  field: string,
  value: string,
) {
  await context.setOffline(true);
  const sheet = await openBill(page, billName);
  await sheet.getByRole('textbox', { name: field }).fill(value);
  await sheet.getByRole('button', { name: 'Save changes' }).click();
  await expect(sheet).toHaveCount(0);
  const followUp = page.getByRole('dialog', { name: 'Update future unpaid bills?' });
  if (field === 'Name') await followUp.getByRole('button', { name: 'Update future bills' }).click();
  await expect(page.getByRole('status').getByText('Waiting to sync')).toBeVisible();
}

async function goOnline(context: BrowserContext, page: Page) {
  await context.setOffline(false);
  await page.reload();
  await reconnect(page);
  await expect(page.getByRole('status').getByText(/Saved|Needs your choice/)).toBeVisible();
}

test.setTimeout(90_000);

test('two people editing the same bill: different fields merge, the same field asks', async ({
  browser,
}) => {
  const sharedSheet = new FakeSheet();
  const nateContext = await browser.newContext();
  const wifeContext = await browser.newContext();
  const nate = await nateContext.newPage();
  const wife = await wifeContext.newPage();
  for (const page of [nate, wife]) await page.clock.setFixedTime(NOW);
  await useFakeGoogle(nate, 'nate@example.com', sharedSheet);
  await useFakeGoogle(wife, 'wife@example.com', sharedSheet);

  // Nate creates the budget and a bill.
  await nate.goto('./');
  await nate.getByRole('button', { name: 'Sign in with Google' }).click();
  await nate.getByRole('button', { name: 'Start a new budget' }).click();
  await nate.getByRole('textbox', { name: /Paycheck amount/ }).fill('3200.00');
  await nate.getByRole('button', { name: 'Create our budget' }).click();
  await expect(nate.getByRole('heading', { level: 1, name: 'This paycheck' })).toBeAttached();
  await nate.goto('./#/bills');
  await nate.getByRole('button', { name: 'Add bill' }).click();
  const addSheet = nate.getByRole('dialog');
  await addSheet.getByRole('textbox', { name: 'Name' }).fill('Internet');
  await addSheet.getByRole('textbox', { name: 'Amount' }).fill('75.00');
  await addSheet.getByRole('button', { name: 'Add bill' }).click();
  await expect(nate.getByRole('status').getByText('Saved')).toBeVisible();
  await expect.poll(() => sharedSheet.rows('Bills').length).toBe(1);

  // His wife's phone is already connected to the same sheet and sees the bill.
  await useConnectedBudget(wife, 'wife@example.com');
  await wife.goto('./#/bills');
  await reconnect(wife);
  await expect(wife.getByRole('button', { name: /^Internet / })).toBeVisible();
  await wife.evaluate('navigator.serviceWorker.ready.then(() => true)');
  await nate.evaluate('navigator.serviceWorker.ready.then(() => true)');

  // Different fields, edited at the same time while offline: both changes are kept.
  await editOffline(nateContext, nate, 'Internet', 'Notes (optional)', 'Call in March');
  await editOffline(wifeContext, wife, 'Internet', 'Name', 'Home internet');
  await goOnline(nateContext, nate);
  await expect.poll(() => billRow(sharedSheet)).toContain('Call in March');
  await goOnline(wifeContext, wife);
  await expect.poll(() => billRow(sharedSheet)).toContain('Home internet');
  await nate.reload();
  await reconnect(nate);
  for (const page of [nate, wife]) {
    const sheet = await openBill(page, 'Home internet');
    await expect(sheet.getByRole('textbox', { name: 'Notes (optional)' })).toHaveValue(
      'Call in March',
    );
    await sheet.getByRole('button', { name: 'Cancel' }).click();
  }

  // The same field, edited at the same time: the second phone to sync is asked to choose.
  await editOffline(nateContext, nate, 'Home internet', 'Notes (optional)', 'Fiber next year');
  await editOffline(wifeContext, wife, 'Home internet', 'Notes (optional)', 'Ask about Wi-Fi');
  await goOnline(nateContext, nate);
  await expect.poll(() => billRow(sharedSheet)).toContain('Fiber next year');
  await goOnline(wifeContext, wife);
  await expect(wife.getByRole('status').getByText('Needs your choice')).toBeVisible();
  await wife.goto('./#/more');
  const question = wife.getByRole('region', { name: 'Needs your choice' });
  await expect(question.getByText('Ask about Wi-Fi')).toBeVisible();
  await expect(question.getByText('Fiber next year')).toBeVisible();
  await question.getByRole('button', { name: 'Keep mine' }).click();
  await expect(question).toHaveCount(0);

  await expect.poll(() => billRow(sharedSheet)).toContain('Ask about Wi-Fi');
  await nate.reload();
  await reconnect(nate);
  const natesCopy = await openBill(nate, 'Home internet');
  await expect(natesCopy.getByRole('textbox', { name: 'Notes (optional)' })).toHaveValue(
    'Ask about Wi-Fi',
  );

  await nateContext.close();
  await wifeContext.close();
});
