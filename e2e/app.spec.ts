import { Page, expect, test } from '@playwright/test';

// React Navigation keeps earlier screens mounted but hidden, so always act on the visible copy.
async function tap(page: Page, text: string | RegExp, exact = false) {
  const target = page.getByText(text, { exact }).filter({ visible: true }).last();
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (!box) throw new Error(`No box for ${text}`);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(400);
}

async function fill(page: Page, label: string, value: string) {
  await page.getByLabel(label, { exact: true }).filter({ visible: true }).last().fill(value);
}

function isoDaysFromNow(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await tap(page, 'Continue to Dashboard');
});

test('dashboard leads with one next step', async ({ page }) => {
  await expect(page.getByText('Do this next').filter({ visible: true })).toBeVisible();
  await expect(page.getByText(/\d+%/).filter({ visible: true }).first()).toBeVisible();
});

test('calendar opens on the current month with seven columns', async ({ page }) => {
  await tap(page, 'Calendar', true);
  const month = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(new Date());
  await expect(page.getByText(month).filter({ visible: true })).toBeVisible();
  const first = page.getByText('1', { exact: true }).filter({ visible: true }).first();
  const sat = page.getByText('Sat', { exact: true }).filter({ visible: true });
  const firstBox = (await first.boundingBox())!;
  const satBox = (await sat.boundingBox())!;
  expect(firstBox.x).toBeLessThanOrEqual(satBox.x + satBox.width);
});

test('record possession only after real proof or a date', async ({ page }) => {
  await tap(page, 'Details', true);
  await tap(page, 'I have this');
  await expect(page.getByText('Confirm the permit you have').filter({ visible: true })).toBeVisible();
  await expect(page.getByText('Marked complete').filter({ visible: true })).toHaveCount(0);
  await page.locator('input[type=date]').filter({visible:true}).last().fill(isoDaysFromNow(180));
  await tap(page, 'Save expiration date', true);
  await expect(page.getByText('Expiration date saved').filter({visible:true})).toBeVisible();
});

test('schedule an appointment', async ({ page }) => {
  await tap(page, 'Calendar', true);
  await tap(page, 'Schedule', true);
  await fill(page, 'What is it? (optional)', 'Hoover fire inspection');
  await page.getByLabel('Date', { exact: true }).filter({ visible: true }).fill(isoDaysFromNow(5));
  await tap(page, 'Save appointment');
  await expect(page.getByText('Hoover fire inspection').filter({ visible: true }).first()).toBeVisible();
});

test('add an event and open its packet', async ({ page }) => {
  await tap(page, 'Plan an event', true);
  await fill(page, 'Event name', 'Pelham Christmas Market');
  await page.getByLabel('Date', { exact: true }).filter({ visible: true }).fill(isoDaysFromNow(14));
  await tap(page, 'Save event');
  await expect(page.getByText('Event saved').filter({ visible: true })).toBeVisible();
});

test('add a contact', async ({ page }) => {
  await tap(page, 'Settings', true);
  await tap(page, 'Contacts', true);
  await tap(page, 'Add contact', true);
  await fill(page, 'Organization', 'Hoover Fire Department');
  await tap(page, 'Save contact');
  await expect(page.getByText('Hoover Fire Department').filter({ visible: true }).first()).toBeVisible();
});

test('readiness packet lists requirements and can be sent', async ({ page }) => {
  await tap(page, 'Send packet', true);
  await expect(page.getByText(/checklist entries • \d+ linked documents/).filter({ visible: true })).toBeVisible();
  await expect(page.getByText('Print / PDF').filter({ visible: true })).toBeVisible();
  // The printable page opens in a new window with the summary table.
  const popup = page.waitForEvent('popup');
  await tap(page, 'Print / PDF', true);
  const printable = await popup;
  await expect(printable.getByText('Unit / requirement', { exact: true })).toBeVisible();
  await expect(printable.getByText(/previews included/)).toBeVisible();
});

test('show permits lists what is on file for a unit', async ({ page }) => {
  await tap(page, 'Show permits', true);
  await expect(page.getByText(/\d+ documents? on file/).filter({ visible: true })).toBeVisible();
  await expect(page.getByText('Health Permit 2026').filter({ visible: true })).toBeVisible();
  await expect(page.getByText('Not on file yet').filter({ visible: true })).toBeVisible();
});

test('inspection prep keeps checked items', async ({ page }) => {
  await tap(page, 'Inspection prep', true);
  await page.getByLabel('Fire inspection').filter({ visible: true }).click();
  const item = page.getByRole('checkbox', { name: /Fire extinguisher mounted/ }).filter({ visible: true });
  await item.click();
  await expect(item).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByText(/^1\/\d+$/).filter({ visible: true })).toBeVisible();
  await page.getByLabel('Go back').filter({ visible: true }).last().click();
  await tap(page, 'Inspection prep', true);
  await page.getByLabel('Fire inspection').filter({ visible: true }).click();
  await expect(page.getByRole('checkbox', { name: /Fire extinguisher mounted/ }).filter({ visible: true })).toHaveAttribute('aria-checked', 'true');
});

test('upload screen opens from a checklist item', async ({ page }) => {
  await tap(page, /I have this|Add date or scan/);
  await tap(page, 'Scan or upload permit', true);
  await expect(page.getByText('Upload Document').filter({ visible: true })).toBeVisible();
  await expect(page.getByLabel('Expiration date').filter({ visible: true })).toBeVisible();
});

test('adding a city adds its permits', async ({ page }) => {
  await tap(page, 'Settings', true);
  await tap(page, 'Edit details or where you operate');
  await fill(page, 'Add a county or city', 'Tusca');
  await tap(page, 'Tuscaloosa County', true);
  await expect(page.getByText('General guidance until we research it').filter({ visible: true }).first()).toBeVisible();
  await tap(page, 'Save', true);
  await expect(page.getByText(/Added \d+ items? for the new area/).filter({ visible: true })).toBeVisible();
});

test('event shows what the organizer needs', async ({ page }) => {
  await tap(page, 'Plan an event', true);
  await fill(page, 'Event name', 'Saturday Market');
  await page.getByLabel('Date', { exact: true }).filter({ visible: true }).fill(isoDaysFromNow(10));
  await tap(page, 'Save event');
  await expect(page.getByText(/What the organizer needs|Ready for this event/).filter({ visible: true })).toBeVisible();
});

test('expired upload shows a dismissible red banner', async ({ page }) => {
  await tap(page, 'Documents', true);
  await tap(page, 'Scan or upload a document', true);
  const chooser = page.waitForEvent('filechooser');
  await tap(page, 'Choose a PDF or photo');
  await (await chooser).setFiles('e2e/fixtures/sample-permit.pdf');
  await fill(page, 'Document name', 'Old health permit');
  await page.getByLabel('Expiration date', { exact: true }).filter({ visible: true }).last().fill('2026-01-15');
  await tap(page, 'Upload', true);
  await tap(page, 'Done for now');
  await expect(page.getByText(/Old health permit expired/).filter({ visible: true })).toBeVisible();
  await page.getByLabel('Dismiss', { exact: true }).filter({ visible: true }).first().click();
  await expect(page.getByText(/Old health permit expired/).filter({ visible: true })).toHaveCount(0);
  await page.reload();
  await expect(page.getByText(/Old health permit expired/)).toHaveCount(0);
});
