import { expect, Page } from '@playwright/test';

/** Collects uncaught exceptions and console errors for the lifetime of a page. */
export function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const text = m.text();
    // WebGL may be unavailable in headless/CI GPUs — the 3D view has its own fallback.
    if (/WebGL|THREE\.WebGLRenderer/i.test(text)) return;
    errors.push(`console: ${text}`);
  });
  return errors;
}

type StoreWindow = Window & { __smartprepStore: any };

export async function openApp(page: Page) {
  await page.goto('/');
  await page.waitForFunction(() => Boolean((window as unknown as StoreWindow).__smartprepStore));
  await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toBeVisible();
}

/** Drives the dev-only store hook (exposed in src/main.tsx). */
export async function store<T>(page: Page, fn: string, ...args: unknown[]): Promise<T> {
  return page.evaluate(
    ([name, a]) => (window as unknown as StoreWindow).__smartprepStore.getState()[name as string](...(a as unknown[])),
    [fn, args] as const
  );
}

export async function goTo(page: Page, pageId: string) {
  await store(page, 'setActivePage', pageId);
}

export async function expectPageRendered(page: Page) {
  await expect(page.locator('main h1').first()).toBeVisible();
  await expect(page.locator('main [role="alert"]')).toHaveCount(0);
}
