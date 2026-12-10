import { test, expect } from '@playwright/test';
import { trackErrors, goTo, expectPageRendered } from './helpers';

const PAGES = ['home', 'recent_projects', 'feature_explorer', 'recommendations', 'security', 'settings'];

test('mobile: key pages render without horizontal page overflow', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/');
  await page.waitForFunction(() => Boolean((window as any).__smartprepStore));

  for (const id of PAGES) {
    await test.step(id, async () => {
      await goTo(page, id);
      await expectPageRendered(page);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect(overflow, `${id} overflows horizontally by ${overflow}px`).toBeLessThanOrEqual(1);
    });
  }
  expect(errors).toEqual([]);
});

test('mobile: the navigation drawer opens and navigates', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => Boolean((window as any).__smartprepStore));
  await page.getByRole('button', { name: 'Ouvrir la navigation' }).click();
  const nav = page.getByRole('navigation', { name: 'Navigation principale' });
  await expect(nav).toBeVisible();
  await nav.getByRole('button', { name: 'Paramètres', exact: true }).click();
  await expect(page.locator('main h1')).toContainText('Paramètres');
});

