import { expect, test } from '@playwright/test';
import { reconnect, useFakeGoogle } from './fakeGoogle.js';

test('planned savings survive reload and only become saved after explicit offline completion', async ({
  page,
  context,
}) => {
  await page.clock.setFixedTime(new Date('2026-12-05T10:00:00'));
  const sheet = await useFakeGoogle(page);
  await page.goto('./');
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await page.getByRole('button', { name: 'Start a new budget' }).click();
  await page.getByRole('textbox', { name: /Paycheck amount/ }).fill('3200.00');
  await page.getByRole('button', { name: 'Create our budget' }).click();
  await page.goto('./#/savings');
  await page.getByRole('button', { name: 'Add a goal' }).click();
  const goal = page.getByRole('dialog');
  await goal.getByRole('textbox', { name: 'Name' }).fill('Trip');
  await goal.getByRole('button', { name: 'Save' }).click();
  await expect(goal).toHaveCount(0);

  await page.clock.setFixedTime(new Date('2026-12-20T10:00:00'));
  await page.goto('./#/paycheck');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Transfer to savings' }).click();
  const entry = page.getByRole('dialog');
  await entry.getByRole('textbox', { name: 'Amount' }).fill('25.00');
  await entry.getByRole('button', { name: /Savings goal/ }).click();
  await page.getByRole('option', { name: 'Trip' }).click();
  await expect(entry.getByRole('radio', { name: /Planned/ })).toBeChecked();
  await entry.getByRole('button', { name: 'Save transfer' }).click();
  await expect(entry).toHaveCount(0);
  await expect.poll(() => sheet.rows('Savings Plans').length).toBe(1);
  expect(sheet.rows('Savings Activity')).toHaveLength(0);

  await page.reload();
  await reconnect(page);
  const summary = page.getByRole('region', { name: 'Pay period summary' });
  await expect(summary.getByText('Includes $25.00 not transferred yet')).toBeVisible();
  const disclosure = summary.getByRole('button', { name: /Still to do/ });
  await expect(disclosure).toHaveAttribute('aria-expanded', 'false');
  await disclosure.click();
  await summary
    .getByRole('region', { name: 'Savings to transfer' })
    .getByRole('button', { name: /Trip/ })
    .click();
  const review = page.getByRole('dialog', { name: 'Review savings' });
  await expect(review.getByRole('radio', { name: /Planned/ })).toBeChecked();
  await context.setOffline(true);
  await review.getByRole('radio', { name: /Planned/ }).press('ArrowRight');
  await expect(review.getByRole('radio', { name: 'Transferred', exact: true })).toBeChecked();
  await review.getByRole('button', { name: 'Save transfer' }).click();
  await expect(review).toHaveCount(0);
  await expect(summary.getByText('Includes $25.00 not transferred yet')).toHaveCount(0);
  await expect(page.getByRole('status').getByText('Waiting to sync')).toBeVisible();
  await context.setOffline(false);
  await expect.poll(() => sheet.rows('Savings Activity').length).toBe(1);

  await page.goto('./#/savings');
  await expect(page.getByText('$25.00 saved')).toBeVisible();
  await page.reload();
  await expect(page.getByText('$25.00 saved')).toBeVisible();
});
