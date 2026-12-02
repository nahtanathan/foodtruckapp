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
  await expect(page.getByText('Add your first truck, trailer or restaurant').filter({ visible: true })).toBeVisible();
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
  await tap(page, 'Add truck, trailer or location', true);
  await fill(page, 'Name (what you call it)', 'Oops Trailer');
  await tap(page, 'Save truck', true);
  await expect(page.getByText('What does Oops Trailer already have?').filter({ visible: true })).toBeVisible();
  await tap(page, "I'm starting from scratch");
  await tap(page, 'Remove', true);
  await expect(page.getByText('Oops Trailer removed').filter({ visible: true })).toBeVisible();
});

test('truck + restaurant: switch locations from the bar at the top', async ({ page }) => {
  await page.goto('/');
  await fill(page, 'Business name', "Uncle G's");
  await tap(page, 'Jefferson County, AL', true);
  await tap(page, 'Birmingham, AL', true);
  await tap(page, 'Build my checklist');
  await fill(page, 'Name (what you call it)', 'The Truck');
  await tap(page, 'Save truck', true);
  await tap(page, "I'm starting from scratch");

  // Only one unit: no bar yet. Add the restaurant from Settings.
  await expect(page.getByText('Everything', { exact: true })).toHaveCount(0);
  await tap(page, 'Settings', true);
  await tap(page, 'Trucks & locations', true);
  await tap(page, 'Add truck, trailer or location', true);
  await tap(page, 'Restaurant or kitchen', true);
  await fill(page, 'Name (what you call it)', "Uncle G's Kitchen");
  await tap(page, 'Hoover, AL', true);
  await tap(page, 'Jefferson County, AL', true);
  await tap(page, 'Save location', true);
  await expect(page.getByText("What does Uncle G's Kitchen already have?").filter({ visible: true })).toBeVisible();
  await expect(page.getByText('Jefferson County food establishment permit', { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(page.getByText('Certificate of occupancy', { exact: true }).filter({ visible: true })).toBeVisible();
  await tap(page, "I'm starting from scratch");
  await page.getByLabel('Go back').filter({ visible: true }).last().click().catch(() => undefined);

  // The bar is there on every tab; working in the restaurant shows only its items + business-wide ones.
  await tap(page, 'Checklist', true);
  await expect(page.getByText('Everything', { exact: true }).filter({ visible: true })).toBeVisible();
  const chip = (name: string) => page.getByRole('tab', { name, exact: true }).filter({ visible: true }).first();
  await chip("Uncle G's Kitchen").click();
  await expect(page.getByText('Hoover business license (this location)', { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(page.getByText('Jefferson County mobile food permit', { exact: true }).filter({ visible: true })).toHaveCount(0);
  await chip('The Truck').click();
  await expect(page.getByText('Jefferson County mobile food permit', { exact: true }).filter({ visible: true }).first()).toBeVisible();
  await tap(page, 'Documents', true);
  await expect(page.getByText('The Truck', { exact: true }).filter({ visible: true }).first()).toBeVisible();
});
