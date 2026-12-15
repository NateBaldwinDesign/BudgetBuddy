import { expect, test } from '@playwright/test';
import { reconnect, useFakeGoogle } from './fakeGoogle.js';

test('leftover savings stay planned until we explicitly record the transfer', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-05T10:00:00'));
  const sheet = await useFakeGoogle(page);
  await page.goto('./');
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await page.getByRole('button', { name: 'Start a new budget' }).click();
  await page.getByRole('textbox', { name: /Paycheck amount/ }).fill('3200.00');
  await page.getByRole('button', { name: 'Create our budget' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'This paycheck' })).toBeAttached();

  await page.goto('./#/more/savings');
  await page.getByRole('button', { name: 'Add a goal' }).click();
  const goalSheet = page.getByRole('dialog');
  await goalSheet.getByRole('textbox', { name: 'Name' }).fill('Rainy day');
  await goalSheet.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('$0.00 saved')).toBeVisible();
  await expect
    .poll(() => sheet.rows('Savings Goals').some((row) => row.includes('Rainy day')))
    .toBe(true);

  // The Dec 18 – Dec 31 paycheck is over by Jan 2.
  await page.clock.setFixedTime(new Date('2027-01-02T10:00:00'));
  await page.reload();
  await reconnect(page);
  const prompt = page.getByRole('dialog', { name: 'Dec 18 – Dec 31 is done' });
  await expect(prompt.getByText('You have $3,200.00 left.', { exact: false })).toBeVisible();
  await prompt.getByText('Save it', { exact: true }).click();
  await expect(prompt.getByRole('button', { name: /Savings goal/ })).toContainText('Rainy day');
  await prompt.getByRole('button', { name: 'Continue anyway' }).click();
  await expect(prompt).toHaveCount(0);

  await expect(page.getByText('$0.00 saved')).toBeVisible();
  await page.goto('./#/paycheck');
  const summary = page.getByRole('region', { name: 'Pay period summary' });
  await summary.getByRole('button', { name: /Still to do/ }).click();
  await summary.getByRole('button', { name: 'Unfinished items from earlier paychecks' }).click();
  const earlier = page.getByRole('dialog', { name: 'Unfinished items from earlier paychecks' });
  await earlier.getByRole('button', { name: /Rainy day/ }).click();
  const savings = page.getByRole('dialog', { name: 'Review savings' });
  await expect(savings.getByRole('radio', { name: /Planned/ })).toBeChecked();
  await savings.getByText('Transferred', { exact: true }).click();
  await savings.getByRole('button', { name: 'Save transfer' }).click();
  await expect(savings).toHaveCount(0);
  await page.goto('./#/savings');
  await expect(page.getByText('$3,200.00 saved')).toBeVisible();
  await page.reload();
  await expect(page.getByText('$3,200.00 saved')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
