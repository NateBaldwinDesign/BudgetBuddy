import { expect, test, type Page } from '@playwright/test';
import { reconnect, useFakeGoogle as installFakeGoogle, type FakeSheet } from './fakeGoogle.js';

const metadata = { Updated: '2027-01-01T00:00:00.000Z', 'Updated By': 'test', Deleted: false };
function seedFunding(sheet: FakeSheet) {
  const replace = (title: string, rows: unknown[][]) => {
    const headers = sheet.tabs.get(title)?.[0];
    if (!headers) throw new Error(`Missing fake tab ${title}`);
    sheet.tabs.set(title, [headers, ...rows]);
  };
  const headers = (title: string) => {
    const row = sheet.tabs.get(title)?.[0];
    if (!row) throw new Error(`Missing fake tab ${title}`);
    return row.map(String);
  };
  const cells = (title: string, row: Record<string, unknown>) =>
    headers(title).map((header) => ({ ...metadata, ...row })[header] ?? '');
  replace(
    'Allowances',
    ['Groceries', 'Gasoline', 'Household needs'].map((name, index) =>
      cells('Allowances', {
        ID: `allowance-${index}`,
        Name: name,
        Per: 'Month',
        'Month Paycheck': '2nd',
      }),
    ),
  );
  replace(
    'Spending Limits',
    [100000, 20000, 15000].map((amountCents, index) =>
      cells('Spending Limits', {
        ID: `limit-${index}`,
        'Allowance ID': `allowance-${index}`,
        'Amount per Period': amountCents / 100,
      }),
    ),
  );
  replace(
    'Pay Periods',
    [
      { id: 'first', startDate: '2027-01-15', endDate: '2027-01-28' },
      { id: 'second', startDate: '2027-01-29', endDate: '2027-02-11' },
      { id: 'feb-first', startDate: '2027-02-12', endDate: '2027-02-25' },
      { id: 'feb-second', startDate: '2027-02-26', endDate: '2027-03-11' },
    ].map((period) =>
      cells('Pay Periods', {
        ID: period.id,
        'Paycheck Date': period.startDate,
        'End Date': period.endDate,
        Status: 'Open',
      }),
    ),
  );
  const settings = sheet.tabs.get('Settings');
  if (!settings) throw new Error('Missing fake settings');
  const keyIndex = headers('Settings').indexOf('Key');
  const valueIndex = headers('Settings').indexOf('Value');
  const row = settings.slice(1).find((cells) => cells[keyIndex] === 'budgetStartDate');
  if (row) row[valueIndex] = '2027-01-15';
  else {
    const next: unknown[] = [];
    next[keyIndex] = 'budgetStartDate';
    next[valueIndex] = '2027-01-15';
    settings.push(next);
  }
}
async function start(page: Page) {
  await page.clock.setFixedTime(new Date('2027-01-15T10:00:00'));
  await page.route('https://**/*', (route) => route.abort());
  const sheet = await installFakeGoogle(page);
  await page.goto('./');
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await page.getByRole('button', { name: 'Start a new budget' }).click();
  await page.getByRole('textbox', { name: /Paycheck amount/ }).fill('3200.00');
  await page.getByRole('button', { name: 'Create our budget' }).click();
  await expect(page.getByRole('status').getByText('Saved', { exact: true })).toBeVisible();
  seedFunding(sheet);
  await page.reload();
  await reconnect(page);
  await page.goto('./#/paycheck/allowances');
  await page.getByRole('button', { name: 'Move allowance funding', exact: true }).click();
  return sheet;
}

for (const scope of ['Just this funding', 'This and future funding']) {
  test(`grouped allowances require a preview and persist ${scope.toLowerCase()}`, async ({
    page,
  }) => {
    const sheet = await start(page);
    const form = page.getByRole('dialog', { name: 'Move allowance funding' });
    for (const name of ['Groceries', 'Gasoline', 'Household needs'])
      await form.getByRole('checkbox', { name: new RegExp(name) }).check();
    await form.getByRole('radio', { name: scope, exact: true }).check();
    await form.getByRole('button', { name: 'Review move' }).click();
    await expect(form.getByRole('region', { name: 'Funding move preview' })).toContainText(
      'Earlier paychecks and recorded purchase charges stay unchanged.',
    );
    await expect(form).toContainText('$1,000.00 moves');
    await form.getByRole('button', { name: 'Move funding', exact: true }).click();
    await expect(form).toHaveCount(0);
    await expect(page.getByRole('status').getByText('Saved', { exact: true })).toBeVisible();
    const commands = sheet.tabs.get('Allowance Funding Changes');
    expect(commands?.length).toBe(2);
    await page.reload();
    await expect(page.getByText(/Funded from Jan 15/).first()).toBeVisible();
  });
}

test('a grouped move saves locally offline and waits to sync', async ({ page, context }) => {
  await start(page);
  const form = page.getByRole('dialog', { name: 'Move allowance funding' });
  await form.getByRole('checkbox', { name: /Groceries/ }).check();
  await context.setOffline(true);
  await expect(form).toContainText('Offline.');
  await form.getByRole('button', { name: 'Review move' }).click();
  await form.getByRole('button', { name: 'Move funding', exact: true }).click();
  await expect(form).toHaveCount(0);
  await expect(page.getByText(/Funded from Jan 15/).first()).toBeVisible();
  await context.setOffline(false);
});
