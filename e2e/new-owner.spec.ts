import { Page, expect, test } from '@playwright/test';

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

test('new owner: setup, then the truck as its own step, then a second truck', async ({ page }) => {
  page.on('dialog', (dialog) => dialog.accept());
  await page.goto('/');
  await fill(page, 'Your name', 'Dana Ruiz');
  await fill(page, 'Business name', 'Smoke & Spoke BBQ');
  await expect(page.getByLabel('First truck or trailer name')).toHaveCount(0);
  await tap(page, 'Jefferson County, AL', true);
  await tap(page, 'Hoover, AL', true);
  await tap(page, 'Build my checklist');

  // Step 2: the truck, with VIN/plate, in one place
  await expect(page.getByText('Add your truck or trailer').filter({ visible: true })).toBeVisible();
  await fill(page, 'Name (what you call it)', 'Big Red');
  await fill(page, 'VIN (optional, helps match scanned permits)', '1T9FT2026TK000001');
  await tap(page, 'Save truck', true);

  // Step 3: quick start includes the truck's own permits
  await expect(page.getByText('What do you already have?').filter({ visible: true })).toBeVisible();
  await expect(page.getByText('Hoover mobile food permit', { exact: true }).filter({ visible: true }).first()).toBeVisible();
  await tap(page, "I'm starting from scratch");
  await expect(page.getByText('Do this next').filter({ visible: true })).toBeVisible();

  // A second truck gets its own quick start, then can be removed if it was a mistake
  await tap(page, 'Settings', true);
  await tap(page, /Manage trucks|Your trucks|Trucks/);
  await tap(page, 'Add Truck', true);
  await fill(page, 'Name (what you call it)', 'Oops Trailer');
  await tap(page, 'Save truck', true);
  await expect(page.getByText('What does Oops Trailer already have?').filter({ visible: true })).toBeVisible();
  await tap(page, "I'm starting from scratch");
  await tap(page, 'Remove', true);
  await expect(page.getByText('Oops Trailer removed').filter({ visible: true })).toBeVisible();
});
