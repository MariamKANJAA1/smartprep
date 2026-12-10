import { test, expect } from '@playwright/test';
import { openApp, trackErrors, store, goTo, expectPageRendered } from './helpers';

const ALL_PAGES = [
  'home', 'dashboard', 'recent_projects', 'import_dataset', 'data_profiling', 'feature_explorer',
  'data_quality', 'recommendations', 'missing_values', 'outliers_analysis', 'encoding_studio',
  'scaling_studio', 'feature_engineering', 'feature_selection', 'before_after', 'leakage_audit',
  'class_imbalance', 'dataset_splitting', 'model_training', 'hyperparameter_tuning', 'evaluation',
  'latent_space_3d', 'api_simulation', 'ml_pipeline', 'reports', 'export_center', 'model_registry',
  'security', 'settings'
];

test('app boots on the home page without errors', async ({ page }) => {
  const errors = trackErrors(page);
  await openApp(page);
  await expect(page).toHaveTitle(/SmartPrep AI/);
  await expect(page.getByRole('heading', { level: 1 }).first()).toContainText('SmartPrep');
  expect(errors).toEqual([]);
});

test('every workspace page renders after a full pipeline run', async ({ page }) => {
  test.slow();
  const errors = trackErrors(page);
  await openApp(page);
  await store(page, 'loadPreloadedDataset', 'bank_fraud');
  await store(page, 'acceptAllRecommendations');
  await store(page, 'runMLTraining');

  for (const id of ALL_PAGES) {
    await test.step(id, async () => {
      await goTo(page, id);
      await expectPageRendered(page);
    });
  }
  expect(errors).toEqual([]);
});

test('sidebar navigation updates the breadcrumb and active item', async ({ page }) => {
  await openApp(page);
  const nav = page.getByRole('navigation', { name: 'Navigation principale' });
  await nav.getByRole('button', { name: 'Recommandations' }).click();
  await expect(page.locator('main h1')).toContainText('Recommandations');
  await nav.getByRole('button', { name: 'Explorateur variables' }).click();
  await expect(page.locator('main h1')).toContainText('Explorateur de variables');
});

test('recommendations: accept all completes the review and the pending filter empties', async ({ page }) => {
  await openApp(page);
  await store(page, 'loadPreloadedDataset', 'bank_fraud', 'recommendations');
  const summary = page.getByRole('region', { name: 'Synthèse des décisions' });
  await expect(summary).toContainText('/ 13 variables décidées');

  // Accept a single recommendation first.
  const firstCard = page.locator('article[aria-label^="Recommandation pour"]').first();
  await firstCard.getByRole('button', { name: 'Accepter' }).click();
  await expect(firstCard.getByRole('button', { name: 'Acceptée' })).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: 'Tout accepter' }).click();
  await expect(summary).toContainText('100%');

  await page.getByRole('tab', { name: /À valider/ }).click();
  await expect(page.getByText('Aucune variable ne correspond à ces filtres')).toBeVisible();
  await page.getByRole('button', { name: 'Réinitialiser les filtres' }).click();
  await expect(page.locator('article[aria-label^="Recommandation pour"]')).toHaveCount(13);
});

test('recent projects: loading another dataset switches the workspace', async ({ page }) => {
  await openApp(page);
  await goTo(page, 'recent_projects');
  await page.getByRole('tab', { name: /Régression/ }).click();
  await expect(page.locator('main article')).toHaveCount(1);
  await page.getByRole('button', { name: /Charger Immobilier/ }).click();
  await expect(page.locator('main h1')).toBeVisible();
  const name = await page.evaluate(() => (window as any).__smartprepStore.getState().datasetState.name);
  expect(name).toContain('Immobilier');
});

test('import: a user CSV file is parsed and profiled', async ({ page }) => {
  await openApp(page);
  await goTo(page, 'import_dataset');
  const csv = ['age;ville;revenu;achat', '34;Rabat;3200,5;1', '51;Fès;;0', '22;Casablanca;1800;0', '45;Rabat;4100;1']
    .join('\n');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'clients.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(csv, 'utf-8')
  });
  await expect
    .poll(() => page.evaluate(() => (window as any).__smartprepStore.getState().datasetState?.total_rows))
    .toBe(4);
  const headers = await page.evaluate(() => (window as any).__smartprepStore.getState().datasetState.headers);
  expect(headers).toEqual(['age', 'ville', 'revenu', 'achat']);
});

test('import: a disallowed file type is rejected', async ({ page }) => {
  await openApp(page);
  await goTo(page, 'import_dataset');
  const before = await page.evaluate(() => (window as any).__smartprepStore.getState().datasetState?.name);
  await page.locator('input[type="file"]').setInputFiles({
    name: 'malware.exe',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from('MZ')
  });
  await expect
    .poll(() => page.evaluate(() => (window as any).__smartprepStore.getState().uploadError))
    .toBeTruthy();
  const after = await page.evaluate(() => (window as any).__smartprepStore.getState().datasetState?.name);
  expect(after).toBe(before);
});

test('security page: every simulated attack is neutralised', async ({ page }) => {
  await openApp(page);
  await goTo(page, 'security');
  await expect(page.getByText(/13 \/ 13 scénarios neutralisés/)).toBeVisible();
  await page.getByLabel('Nom de fichier simulé').fill('rapport.xlsx');
  await expect(page.getByText('Autorisé · format XLSX')).toBeVisible();
  await page.getByRole('button', { name: 'Double extension' }).click();
  await expect(page.getByLabel('Nom de fichier simulé')).toHaveValue('data.csv.exe');
});

test('settings: theme switch toggles dark mode on the document', async ({ page }) => {
  await openApp(page);
  await goTo(page, 'settings');
  await page.getByRole('radio', { name: /Sombre Ardoise/ }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.getByRole('radio', { name: /Clair Albâtre/ }).click();
  await expect(page.locator('html')).not.toHaveClass(/dark/);
});

test('API: health and predict endpoints respond', async ({ request }) => {
  const health = await request.get('/api/health');
  expect(health.ok()).toBe(true);
  expect((await health.json()).status).toBe('healthy');

  const pred = await request.post('/api/predict', {
    data: { records: [{ montant: 25000, score_risque_client: 0.9, devise: 'EUR', heure: '02:00:00' }] }
  });
  expect(pred.ok()).toBe(true);
  expect((await pred.json()).predictions[0].prediction).toBe(1);
});
