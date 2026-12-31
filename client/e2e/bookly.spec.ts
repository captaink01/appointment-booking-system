import { test, expect, type Page } from '@playwright/test';
import { DateTime } from 'luxon';
const action = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
async function link(page: Page, name: string) {
  await page.getByRole('link', { name, exact: true }).click();
}
async function photo(page: Page, name: string) {
  if (!process.env.SCREENSHOTS) return;
  await page.evaluate(() => document.fonts.ready);
  await page.mouse.move(1, 1);
  await page.screenshot({
    path: process.env.SCREENSHOTS + '/' + name + '.png',
    animations: 'disabled',
  });
}
test('local demo, persisted theme, booking, owner confirmation and reset', async ({
  page,
}, info) => {
  const form = info.project.name;
  const urls: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/api/')) urls.push(r.url());
  });
  await page.goto('/');
  await expect(page.getByText('Next available')).toBeVisible();
  await photo(page, form + '-light');
  await action(page, 'Switch to dark mode').click();
  await page.reload();
  await expect(action(page, 'Switch to light mode')).toBeVisible();
  await expect(page.getByText('Next available')).toBeVisible();
  await photo(page, form + '-dark');
  await action(page, 'Switch to light mode').click();
  await action(page, 'Take a tour').click();
  await action(page, 'Next').click();
  await action(page, 'Next').click();
  await action(page, 'Try booking').click();
  await page.getByRole('button', { name: /Classic haircut/ }).click();
  await action(page, 'Next day').click();
  await action(page, '9:00 AM').click();
  await photo(page, form + '-pick');
  await action(page, 'Request visit').click();
  await expect(page.getByText('Request received')).toBeVisible();
  await action(page, 'Owner view').click();
  await action(page, 'Week').click();
  await expect(page.locator('.week')).toBeVisible();
  await photo(page, form + '-owner');
  await link(page, 'Appointments');
  await page.getByLabel('Search').fill('Alex');
  await page.getByLabel('Filter status').selectOption('PENDING');
  const visit = page.locator('article').filter({ hasText: '9:00 AM' });
  await visit.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByText('Visit confirmed')).toBeVisible();
  await expect(visit).toHaveCount(0);
  await action(page, 'Customer view').click();
  await expect(page.getByRole('heading', { name: 'Choose a service' })).toBeVisible();
  if (form === 'phone') await action(page, 'Toggle navigation').click();
  await link(page, 'My appointments');
  await expect(visit).toContainText('confirmed');
  await action(page, 'Reset').click();
  await action(page, 'Reset demo').click();
  await expect(visit).toHaveCount(0);
  await expect(page.locator('.visit').first()).toBeVisible();
  expect(urls).toEqual([]);
});
test('owner services, hours, closures and customer history', async ({ page }, info) => {
  await page.goto('/');
  if (info.project.name === 'phone') await action(page, 'Toggle navigation').click();
  await action(page, 'Owner demo').click();
  await link(page, 'Services');
  await action(page, 'New service').click();
  await page.getByLabel('Service name').fill('Styling');
  await page.getByLabel('Price').fill('18.50');
  await action(page, 'Save service').click();
  const item = page.locator('article').filter({ hasText: 'Styling' });
  await item.getByText('Archive', { exact: true }).click();
  await expect(item).toContainText('Archived');
  await link(page, 'Hours');
  const blocked = DateTime.utc().plus({ days: 1 }).toISODate()!;
  await page.getByLabel('Blocked date').fill(blocked);
  await action(page, 'Block date').click();
  await action(page, 'Save hours').click();
  await expect(page.getByText('Studio hours saved')).toBeVisible();
  await link(page, 'Customers');
  await page.getByRole('link', { name: /Alex Morgan/ }).click();
  await expect(page.locator('article').first()).toContainText('Alex Morgan');
  await action(page, 'Customer view').click();
  await expect(page.getByText('Styling')).toHaveCount(0);
  await page.getByRole('button', { name: /Beard trim/ }).click();
  await action(page, 'Next day').click();
  await expect(page.getByText(/No times available/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
test('real PostgreSQL account, session restore, reschedule and cancellation', async ({
  page,
}, info) => {
  const day = DateTime.utc().plus({ weeks: 2 }).startOf('week');
  const slot = info.project.name === 'desktop' ? '9:00 AM' : '11:00 AM';
  const replacement = info.project.name === 'desktop' ? '9:30 AM' : '11:30 AM';
  await page.goto('/register');
  await page.getByLabel('Full name').fill('Test ' + info.project.name);
  await page.getByLabel('Email').fill(info.project.name + '@example.test');
  await page.getByLabel('Password').fill('client-only-test');
  await action(page, 'Create account').click();
  await page.getByRole('button', { name: /^Haircut/ }).click();
  if (day.month !== DateTime.utc().month) await action(page, 'Next month').click();
  await action(page, day.toISODate()!).click();
  await action(page, slot).click();
  await action(page, 'Request visit').click();
  await page.locator('.result').getByRole('link').click();
  await expect(page.locator('article')).toContainText('pending');
  await page.reload();
  await link(page, 'Reschedule');
  await action(page, replacement).click();
  await action(page, 'Request new time').click();
  await page.locator('.result').getByRole('link').click();
  await expect(page.locator('article')).toContainText(replacement);
  await action(page, 'Cancel visit').click();
  await action(page, 'Yes, cancel').click();
  await expect(page.locator('article')).toContainText('cancelled');
  await action(page, 'Sign out').click();
  await expect(action(page, 'Book a visit')).toBeVisible();
});
test('private studio can review real visit history and manage services', async ({ page }, info) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('studio@example.test');
  await page.getByLabel('Password').fill('ephemeral-studio');
  await action(page, 'Log in').click();
  await expect(page.getByRole('heading', { name: 'Calendar' })).toBeVisible();
  await link(page, 'Services');
  await action(page, 'New service').click();
  const name = 'Wash ' + info.project.name;
  await page.getByLabel('Service name').fill(name);
  await page.getByLabel('Price').fill('21.50');
  await action(page, 'Save service').click();
  await expect(page.getByText(name)).toBeVisible();
  await page.reload();
  await expect(page.getByText(name)).toBeVisible();
  await link(page, 'Hours');
  await expect(page.getByLabel('Friday start')).toHaveValue('09:00');
  await action(page, 'Sign out').click();
  await expect(action(page, 'Book a visit')).toBeVisible();
});
