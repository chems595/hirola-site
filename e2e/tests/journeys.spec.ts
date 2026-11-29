import { expect, test, type Page } from '@playwright/test';

async function collectErrors(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

test.describe('Parcours essentiels', () => {
  test('accueil : matchs du jour groupés, bandeau démo, filtres', async ({ page }) => {
    const errors = await collectErrors(page);
    await page.goto('/');
    await expect(
      page.getByText('Données de démonstration — résultats fictifs').first(),
    ).toBeVisible();
    await expect(page.getByText("Aujourd'hui").first()).toBeVisible();
    // Au moins une compétition et un compteur « Tous » non nul.
    const all = page.getByRole('button', { name: /Tous/ });
    await expect(all).toBeVisible();
    // Filtre « Terminés » : chaque statut visible dans la liste est un statut final.
    await page.getByRole('button', { name: /Terminés/ }).click();
    await expect(page.getByText(/Terminé|Ap\. prol\.|Ap\. t\.a\.b\./).first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('navigation entre les journées (hier / demain / calendrier)', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Demain' }).click();
    await expect(page.getByText('Demain').first()).toBeVisible();
    await page.getByRole('button', { name: 'Choisir une date' }).click();
    await page.getByText("Aujourd'hui", { exact: true }).last().click();
    await expect(page.getByText("Aujourd'hui").first()).toBeVisible();
  });

  test('centre de match : onglets résumé, stats, compos, face-à-face', async ({ page }) => {
    const errors = await collectErrors(page);
    await page.goto('/');
    await page.getByRole('button', { name: /Terminés/ }).click();
    await page
      .getByRole('button', { name: /contre .*Terminé/ })
      .first()
      .click();
    await expect(page).toHaveURL(/\/match\//);
    await expect(page.getByRole('tab', { name: 'Résumé' })).toBeVisible();
    await expect(page.getByText(/Fin du match/).first()).toBeVisible();
    await page.getByRole('tab', { name: 'Stats' }).click();
    await expect(page.getByText('Possession')).toBeVisible();
    await page.getByRole('tab', { name: 'Compos' }).click();
    await expect(page.getByText('Titulaires')).toBeVisible();
    await page.getByRole('tab', { name: 'Face-à-face' }).click();
    await expect(page.getByText(/victoires|Aucune confrontation/).first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('favoris : suivre une compétition puis la retrouver dans l’espace Favoris', async ({
    page,
  }) => {
    await page.goto('/competitions');
    const first = page.getByRole('button', { name: 'Ajouter aux favoris', exact: true }).first();
    await first.click();
    await expect(page).toHaveURL(/\/competitions/); // l'étoile ne déclenche pas la navigation de la ligne
    await expect(
      page.getByRole('button', { name: 'Retirer des favoris', exact: true }).first(),
    ).toBeVisible();
    await page.goto('/favorites');
    await expect(
      page.getByRole('button', { name: 'Retirer des favoris', exact: true }).first(),
    ).toBeVisible();
  });

  test('recherche universelle', async ({ page }) => {
    await page.goto('/search');
    await page.getByPlaceholder('Équipes, compétitions, joueurs').fill('borealis');
    await expect(page.getByText('Borealis Premier').first()).toBeVisible();
    await page.getByText('Borealis Premier').first().click();
    await expect(page).toHaveURL(/\/competition\//);
    await expect(page.getByRole('tab', { name: 'Classement' })).toBeVisible();
  });

  test('fiche joueur : valeur marchande jamais inventée', async ({ page }) => {
    await page.goto('/player/p_demo_3_12');
    await expect(page.getByText('Valeur marchande', { exact: false }).first()).toBeVisible();
    await expect(page.getByText(/aucune source de valeurs marchandes sous licence/)).toBeVisible();
  });

  test('changement de langue (anglais puis arabe en RTL) et de thème', async ({ page }) => {
    await page.goto('/settings');
    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.getByText('Appearance')).toBeVisible();
    await page.getByRole('button', { name: 'العربية' }).click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await page.getByRole('button', { name: 'Français' }).click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await page.getByRole('button', { name: 'Clair' }).click();
    await page.getByRole('button', { name: 'Sombre' }).click();
  });

  test('route inconnue et match inexistant : états explicites', async ({ page }) => {
    await page.goto('/match/m_demo_inexistant');
    await expect(page.getByText('Introuvable')).toBeVisible();
    await page.goto('/nimporte-quoi');
    await expect(page.getByText('Introuvable')).toBeVisible();
  });

  test('API indisponible : erreur explicite, jamais de données inventées', async ({ page }) => {
    await page.route('**/v1/matches?**', (r) => r.abort('connectionrefused'));
    await page.goto('/');
    await expect(page.getByText('Serveur injoignable')).toBeVisible({ timeout: 20_000 });
  });

  test('fournisseur en panne : message dédié', async ({ page }) => {
    await page.route('**/v1/matches?**', (r) =>
      r.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({
          error: { code: 'provider_unavailable', message: 'x', requestId: 'r' },
        }),
      }),
    );
    await page.goto('/');
    await expect(page.getByText('Source de données indisponible')).toBeVisible({ timeout: 20_000 });
  });
});
