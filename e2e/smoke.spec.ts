import { expect, test as base, type Locator, type Page } from '@playwright/test';

/** Every test fails on an uncaught exception or a console error, even if its assertions pass. */
const test = base.extend<{ errors: string[] }>({
  errors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
      await use(errors);
      expect(errors, 'console errors').toEqual([]);
    },
    { auto: true },
  ],
});

// Konsta keeps closed overlays in the DOM: dialogs and backdrops invisible, popups and action
// sheets only moved off screen. Filter by visibility, and scope popup controls to their popup.
const shown = (l: Locator) => l.filter({ visible: true });
const button = (page: Page, name: string) => shown(page.getByRole('button', { name, exact: true }));
const popup = (page: Page, title: string) => page.locator('.k-popup').filter({ hasText: title });
const link = (scope: Locator, name: string) => scope.getByRole('link', { name, exact: true });

async function signIn(page: Page, email = 'demo@kupimi.rs') {
  await page.goto('/');
  await page.getByPlaceholder('ime@primer.rs').fill(email);
  await page.getByPlaceholder('Lozinka').fill('demo1234');
  await page.getByRole('button', { name: 'Prijavi se' }).click();
}

test('lists, new list, items and list settings', async ({ page }) => {
  await signIn(page);
  await expect(page.getByText('Nedeljna')).toBeVisible();

  await page.getByLabel('Nova lista ili pridruživanje').click();
  await button(page, 'Nova lista').click();
  await page.getByPlaceholder('Naziv, npr. Nedeljna').fill('Proba');
  await button(page, 'Napravi').click();
  await expect(page.getByText('Lista je prazna')).toBeVisible();

  const add = page.getByLabel('Dodaj stavku');
  await add.fill('Mleko');
  await add.press('Enter');
  await add.fill('Hleb');
  await add.press('Enter');
  await add.blur();
  await expect(page.getByText('0 od 2')).toBeVisible();

  await page.getByRole('button', { name: /^Mleko/, pressed: false }).click();
  await expect(page.getByText('1 od 2')).toBeVisible();
  await page.getByRole('button', { name: /^Kupljeno/ }).click();
  // Toggling briefly shows the row twice: the old one slides out as it appears under "Kupljeno".
  await expect(page.getByRole('button', { name: /^Mleko/, pressed: true })).toHaveCount(1);

  await page.getByLabel('Podešavanja liste').click();
  const settings = popup(page, 'Podešavanja liste');
  await expect(settings).toBeInViewport();
  await link(settings, 'Gotovo').click();
  await expect(settings).not.toBeInViewport();
});

test('item popup opens from the desktop hover button', async ({ page, isMobile }) => {
  test.skip(isMobile, 'phones open it by swiping');
  await signIn(page);
  await page.getByText('Nedeljna').click();
  await page.getByRole('button', { pressed: false }).first().hover();
  await page
    .getByRole('button', { name: /^Izmeni / })
    .first()
    .click();
  const item = popup(page, 'Kategorija');
  await expect(item).toBeInViewport();
  await link(item, 'Otkaži').click();
  await expect(item).not.toBeInViewport();
});

test('join by code shows an error for a wrong code', async ({ page }) => {
  await signIn(page);
  await page.getByLabel('Nova lista ili pridruživanje').click();
  await button(page, 'Pridruži se kodom').click();
  await page.getByPlaceholder('ABCD-EFGH').fill('XXXXXXXX');
  await button(page, 'Pridruži se').click();
  // The dialog stays open with an inline error instead of navigating.
  await expect(page.getByPlaceholder('ABCD-EFGH')).toBeVisible();
  await expect(shown(page.locator('.text-danger'))).not.toBeEmpty();
});

test('settings and sign out', async ({ page }) => {
  await signIn(page);
  await page.getByLabel('Podešavanja').click();
  await expect(page.getByText('demo@kupimi.rs')).toBeVisible();
  await button(page, 'Odjavi se').click();
  await expect(page.getByRole('button', { name: 'Prijavi se' })).toBeVisible();
});

test('offline mode disables writes', async ({ page }) => {
  await signIn(page);
  await page.getByText('Nedeljna').click();
  await button(page, 'DEMO').click();
  const demo = popup(page, 'Demo kontrole');
  await demo.locator('.k-toggle').click();
  await link(demo, 'Gotovo').click();
  await expect(page.getByRole('status').filter({ hasText: 'Nema interneta' })).toBeVisible();
  await expect(page.getByLabel('Dodaj stavku')).toBeDisabled();
});

test('unapproved account sees the pending screen', async ({ page }) => {
  await signIn(page, 'novi@kupimi.rs');
  await expect(page.getByText('Nalog čeka odobrenje')).toBeVisible();
});
