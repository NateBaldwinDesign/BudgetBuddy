import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { useFakeGoogle } from './fakeGoogle.js';

const fixture = fileURLToPath(new URL('../fixtures/legacy-period.csv', import.meta.url));

test('importing an old pay-period tab adds its bills to the plan', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-05T10:00:00'));
  await useFakeGoogle(page);
  await page.goto('./');
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await page.getByRole('button', { name: 'Start a new budget' }).click();
  await page.getByRole('textbox', { name: /Paycheck amount/ }).fill('3200');
  await page.getByRole('button', { name: 'Create our budget' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'This paycheck' })).toBeAttached();

  await page.goto('./#/more');
  await page.getByRole('button', { name: /Import from old sheets/ }).click();
  await page.locator('input[type="file"]').setInputFiles(fixture);
  await expect(page.getByText('legacy-period.csv', { exact: true })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /Local Internet/ })).toBeChecked();

  await page.getByRole('button', { name: /^Import \d+ items$/ }).click();
  await expect(page.getByRole('heading', { name: 'Import finished' })).toBeVisible();
  await page.getByRole('link', { name: 'See your bills' }).click();
  await expect(
    page.getByRole('region', { name: 'Bills' }).getByText('Local Internet'),
  ).toBeVisible();
});
