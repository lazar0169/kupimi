import { expect, test as base, type Locator, type Page } from '@playwright/test';
import { createAccount, createList, inviteCode, PASSWORD, type Account } from './accounts.ts';

/**
 * Runs against the local Supabase stack (`supabase start`). Each worker gets its own approved
 * account with a "Nedeljna" list. Every test fails on an uncaught exception or a console error,
 * even if its assertions pass.
 */
const test = base.extend<{ errors: string[] }, { account: Account }>({
  account: [
    // Playwright requires the object pattern for fixtures, even when no fixture is used.
    // eslint-disable-next-line no-empty-pattern
    async ({}, use) => {
      const account = await createAccount({ approved: true });
      await createList(account, 'Nedeljna', [
        ['Mleko', 'mleko', 'mlecni'],
        ['Hleb', 'hleb', 'hleb'],
      ]);
      await use(account);
    },
    { scope: 'worker' },
  ],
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

async function signIn(page: Page, email: string) {
  await page.goto('/');
  await page.getByPlaceholder('ime@primer.rs').fill(email);
  await page.getByPlaceholder('Lozinka').fill(PASSWORD);
  await page.getByRole('button', { name: 'Prijavi se' }).click();
}

test('lists, new list, items and list settings', async ({ page, account }) => {
  await signIn(page, account.email);
  await expect(page.getByText('Nedeljna')).toBeVisible();

  await page.getByLabel('Nova lista ili pridruživanje').click();
  await button(page, 'Nova lista').click();
  await page.getByPlaceholder('Naziv, npr. Nedeljna').fill('Proba');
  await button(page, 'Napravi').click();
  await expect(page.getByText('Lista je prazna')).toBeVisible();

  await page.getByLabel('Dodaj stavku').click();
  const add = page.getByLabel('Naziv stavke');
  await expect(add).toBeFocused();
  await add.fill('Mleko');
  await add.press('Enter');
  await add.fill('Hleb');
  await add.press('Enter');
  await expect(page.getByText('Dodato: Hleb, Mleko')).toBeVisible();
  await page
    .getByRole('dialog', { name: 'Dodavanje stavki' })
    .getByRole('button', { name: 'Gotovo' })
    .click();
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

test('item popup opens from the desktop hover button', async ({ page, account, isMobile }) => {
  test.skip(isMobile, 'phones open it by swiping');
  await signIn(page, account.email);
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

test('join by code shows an error for a wrong code', async ({ page, account }) => {
  await signIn(page, account.email);
  await page.getByLabel('Nova lista ili pridruživanje').click();
  await button(page, 'Pridruži se kodom').click();
  await page.getByPlaceholder('ABCD-EFGH').fill('XXXXXXXX');
  await button(page, 'Pridruži se').click();
  // The dialog stays open with an inline error instead of navigating.
  await expect(page.getByPlaceholder('ABCD-EFGH')).toBeVisible();
  await expect(shown(page.locator('.text-danger'))).not.toBeEmpty();
});

test('the password can be shown and hidden', async ({ page }) => {
  await page.goto('/');
  const password = page.getByPlaceholder('Lozinka');
  await password.fill('tajna');
  await expect(password).toHaveAttribute('type', 'password');
  await page.getByLabel('Prikaži lozinku').click();
  await expect(password).toHaveAttribute('type', 'text');
  await page.getByLabel('Sakrij lozinku').click();
  await expect(password).toHaveAttribute('type', 'password');
});

test('settings and sign out', async ({ page, account }) => {
  await signIn(page, account.email);
  await page.getByLabel('Podešavanja').click();
  await expect(page.getByText(account.email)).toBeVisible();
  await button(page, 'Odjavi se').click();
  await expect(page.getByRole('button', { name: 'Prijavi se' })).toBeVisible();
});

test('offline mode disables writes', async ({ page, account }) => {
  await signIn(page, account.email);
  await page.getByText('Nedeljna').click();
  await expect(page.getByLabel('Dodaj stavku')).toBeEnabled();
  await page.context().setOffline(true);
  await expect(page.getByRole('status').filter({ hasText: 'Nema interneta' })).toBeVisible();
  await expect(page.getByLabel('Dodaj stavku')).toBeDisabled();
});

test('unapproved account sees the pending screen', async ({ page }) => {
  const pending = await createAccount({ approved: false });
  await signIn(page, pending.email);
  await expect(page.getByText('Nalog čeka odobrenje')).toBeVisible();
});

test('a second member joins by code and sees changes live', async ({ page, account, browser }) => {
  const listId = await createList(account, 'Zajednička', []);
  const other = await createAccount({ approved: true, displayName: 'Druga' });
  const otherContext = await browser.newContext();
  const otherPage = await otherContext.newPage();
  try {
    await signIn(otherPage, other.email);
    await otherPage.getByLabel('Nova lista ili pridruživanje').click();
    await button(otherPage, 'Pridruži se kodom').click();
    await otherPage.getByPlaceholder('ABCD-EFGH').fill(await inviteCode(listId));
    await button(otherPage, 'Pridruži se').click();
    await expect(otherPage.getByText('Lista je prazna')).toBeVisible();

    await signIn(page, account.email);
    // exact: the sign-in screen's tagline also contains "Zajednička".
    await page.getByText('Zajednička', { exact: true }).click();
    await page.getByLabel('Dodaj stavku').click();
    const add = page.getByLabel('Naziv stavke');
    await add.fill('Jogurt');
    await add.press('Enter');

    // Realtime: the other member sees the item without reloading.
    await expect(otherPage.getByRole('button', { name: /^Jogurt/ })).toBeVisible();
    // The write reached the server: it survives a reload.
    await page
      .getByRole('dialog', { name: 'Dodavanje stavki' })
      .getByRole('button', { name: 'Gotovo' })
      .click();
    await page.reload();
    await expect(page.getByRole('button', { name: /^Jogurt/ })).toBeVisible();
  } finally {
    await otherContext.close();
  }
});
