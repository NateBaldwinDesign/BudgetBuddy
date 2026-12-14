import { expect, test } from '@playwright/test';
import { reconnect, useFakeGoogle } from './fakeGoogle.js';

test('when a paycheck ends, we move what is left into a savings goal', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-05T10:00:00'));
  await useFakeGoogle(page);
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

  // The Dec 18 – Dec 31 paycheck is over by Jan 2.
  await page.clock.setFixedTime(new Date('2027-01-02T10:00:00'));
  await page.reload();
  await reconnect(page);
  const prompt = page.getByRole('dialog', { name: 'Dec 18 – Dec 31 is done' });
  await expect(prompt.getByText('You have $3,200.00 left.', { exact: false })).toBeVisible();
  await prompt.getByText('Save it', { exact: true }).click();
  await prompt.getByRole('button', { name: 'Done' }).click();
  await expect(prompt).toHaveCount(0);

  await expect(page.getByText('$3,200.00 saved')).toBeVisible();
  await page.reload();
  await expect(page.getByText('$3,200.00 saved')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
