#!/usr/bin/env node
/**
 * Simulation financière PROJET FOOTBALL — ESTIMATIONS, PAS DES GARANTIES.
 * Usage : node docs/finance/simulate.mjs > docs/finance/SIMULATION_RESULTS.md
 * Toutes les hypothèses sont dans HYP ci-dessous (sources : docs/research/*.md).
 * Montants en euros, par mois. « Utilisateurs actifs » = actifs mensuels (MAU).
 */

const HYP = {
  scenarios: [100, 500, 1_000, 5_000, 10_000, 50_000, 100_000],
  /** Variantes prudente / centrale / optimiste. */
  cases: {
    prudent: { ecpmFactor: 0.6, premiumConv: 0.005, affiliateFactor: 0.5 },
    central: { ecpmFactor: 1.0, premiumConv: 0.012, affiliateFactor: 1.0 },
    optimiste: { ecpmFactor: 1.5, premiumConv: 0.025, affiliateFactor: 1.6 },
  },
  usage: {
    sessionsPerMonth: 22, // utilisateur actif d'app de scores : quasi quotidien les jours de match
    platformShareIOS: 0.4,
  },
  ads: {
    /** Part des utilisateurs gratuits exposés à la pub (hors Premium, hors mineurs/limites). */
    servedShare: 0.9,
    /** Taux de remplissage moyen. */
    fill: 0.8,
    /** Impressions par session et par format (placements limités volontairement). */
    perSession: { banner: 1.2, native: 0.8, interstitial: 0.03 }, // interstitiel : seulement en sortie d'un match terminé, plafonné
    /** Rewarded : vues par utilisateur gratuit et par mois (opt-in : ex. débloquer 24 h de stats avancées). */
    rewardedPerUserMonth: 0.3,
    /**
     * eCPM centraux (€) France, mix 40 % iOS / 60 % Android, puis ×0,6 car nous servons des
     * annonces NON personnalisées (hypothèse, non sourcée). Base sourcée : Appodeal juin 2023 via
     * Statista — interstitiel iOS 5,55 $ / Android 3,14 $ ; rewarded 9,82 $ / 4,69 $ ; bannières
     * « tier 2 » 0,80–2,00 $ (Playwire). Natif : hypothèse entre bannière et interstitiel.
     */
    ecpm: { banner: 0.3, native: 0.7, interstitial: 2.3, rewarded: 3.7 },
  },
  premium: {
    priceMonthlyTTC: 2.49, // repères : FotMob 1,99 €/mois · Flashscore+ 3,99 €/mois
    priceYearlyTTC: 19.99, // repères : FotMob 17,99 €/an · Flashscore+ 33,99 €/an
    yearlyMix: 0.65,
    vat: 0.2, // TVA FR incluse dans le prix TTC, reversée par les stores
    storeCommission: 0.15, // Apple Small Business Program (15 %) ; Google ≈ 15 % (10 % + 5 % Play Billing, EEE depuis 30/06/2026)
    monthlyChurnOfMonthly: 0.12,
  },
  oneTime: {
    /** Achats ponctuels (packs de thèmes, pack « saison archivée ») : part des MAU acheteurs / mois. */
    buyersShare: 0.002,
    avgPriceTTC: 4.0, // mix : retrait de pub à vie 9,99 €, packs de thèmes 1,99 €, pourboires
  },
  affiliate: {
    /** Clics sortants vers boutiques officielles / billetteries officielles par MAU et par mois. */
    clicksPerMAU: 0.03,
    conversion: 0.025,
    avgBasket: 70,
    commission: 0.06,
  },
  sponsoring: {
    /** Sponsoring direct réaliste seulement à partir d'une audience suffisante. */
    minMAU: 50_000,
    perMonthAt100k: 1_500, // HYPOTHÈSE non sourcée (aucun CPM de sponsoring public trouvé pour la France)
  },
  costs: {
    /** Coûts fixes mensuels (€) par palier de MAU : hébergement UE, BDD, Redis, CDN, monitoring. */
    infra: [
      [1_000, 60],
      [10_000, 150],
      [50_000, 600],
      [100_000, 1_200],
    ],
    /** Licence de données sportives (€ / mois) — À REMPLACER par le devis réel de redistribution. */
    data: [
      [10_000, 130],
      [100_000, 300],
    ],
    storesAndTools: 15, // Apple 99 $/an + Google 25 $ amortis, domaines, e-mail
    revenueCat: 0, // gratuit sous le seuil de MTR (voir recherche) ; 1 % au-delà
    revenueCatThresholdEUR: 2_300,
    aiPerPremiumUser: 0.05, // résumés IA (modèle léger) — coût marginal par abonné et par mois
    legalAmortized: 150, // AIPD, CGV, conseil juridique : ~3 600 € sur 24 mois
    supportPerThousandMAU: 4,
  },
};

const tier = (table, mau) => (table.find(([max]) => mau <= max) ?? table[table.length - 1])[1];
const eur = (n) => `${Math.round(n).toLocaleString('fr-FR')} €`;

function simulate(mau, c) {
  const h = HYP;
  const premiumUsers = mau * c.premiumConv;
  const free = mau - premiumUsers;
  const exposed = free * h.ads.servedShare;
  const sess = exposed * h.usage.sessionsPerMonth;
  const imp = {
    banner: sess * h.ads.perSession.banner * h.ads.fill,
    native: sess * h.ads.perSession.native * h.ads.fill,
    interstitial: sess * h.ads.perSession.interstitial * h.ads.fill,
    rewarded: exposed * h.ads.rewardedPerUserMonth,
  };
  const ads = Object.entries(imp).reduce((s, [k, v]) => s + (v / 1000) * h.ads.ecpm[k] * c.ecpmFactor, 0);

  const p = h.premium;
  const netFactor = (1 / (1 + p.vat)) * (1 - p.storeCommission);
  const grossPremium = premiumUsers * (p.yearlyMix * (p.priceYearlyTTC / 12) + (1 - p.yearlyMix) * p.priceMonthlyTTC);
  const premiumNet = grossPremium * netFactor;
  const storeFees = grossPremium / (1 + p.vat) - premiumNet;

  const oneTimeGross = mau * h.oneTime.buyersShare * h.oneTime.avgPriceTTC;
  const oneTimeNet = oneTimeGross * netFactor;

  const a = h.affiliate;
  const affiliate = mau * a.clicksPerMAU * a.conversion * a.avgBasket * a.commission * c.affiliateFactor;
  const sponsoring = mau >= h.sponsoring.minMAU ? (h.sponsoring.perMonthAt100k * mau) / 100_000 : 0;

  const revenue = ads + premiumNet + oneTimeNet + affiliate + sponsoring;
  const k = h.costs;
  const mtr = premiumNet + oneTimeNet;
  const costs = {
    infra: tier(k.infra, mau),
    data: tier(k.data, mau),
    tools: k.storesAndTools,
    revenueCat: mtr > k.revenueCatThresholdEUR ? mtr * 0.01 : 0,
    ai: premiumUsers * k.aiPerPremiumUser,
    legal: k.legalAmortized,
    support: (mau / 1000) * k.supportPerThousandMAU,
  };
  const totalCosts = Object.values(costs).reduce((s, v) => s + v, 0);
  return { mau, premiumUsers, ads, premiumNet, storeFees, oneTimeNet, affiliate, sponsoring, revenue, costs, totalCosts, result: revenue - totalCosts };
}

const out = [];
out.push('# Résultats de simulation (générés)\n');
out.push(`> Généré par \`docs/finance/simulate.mjs\` le ${new Date().toISOString().slice(0, 10)}. **Estimations indicatives, aucune garantie.** Montants mensuels en euros, hors TVA, après commissions des stores. Hypothèses : voir le script et \`docs/MONETIZATION_STRATEGY.md\` §7.\n`);
for (const [name, c] of Object.entries(HYP.cases)) {
  out.push(`\n## Cas ${name} (eCPM ×${c.ecpmFactor}, conversion Premium ${(c.premiumConv * 100).toFixed(1)} %)\n`);
  out.push('| MAU | Publicité | Premium (net) | Achats ponctuels | Affiliation | Sponsoring | **CA net** | Coûts | dont données | **Résultat** | Abonnés |');
  out.push('|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const mau of HYP.scenarios) {
    const r = simulate(mau, c);
    out.push(`| ${mau.toLocaleString('fr-FR')} | ${eur(r.ads)} | ${eur(r.premiumNet)} | ${eur(r.oneTimeNet)} | ${eur(r.affiliate)} | ${eur(r.sponsoring)} | **${eur(r.revenue)}** | ${eur(r.totalCosts)} | ${eur(r.costs.data)} | **${eur(r.result)}** | ${Math.round(r.premiumUsers)} |`);
  }
}
// Sensibilité : licence de données « entreprise » à 1 000 €/mois (devis inconnu)
out.push('\n## Sensibilité — licence de données à 1 000 €/mois (cas central)\n');
out.push('| MAU | CA net | Coûts | Résultat |');
out.push('|---:|---:|---:|---:|');
const saved = HYP.costs.data;
HYP.costs.data = [[1e9, 1000]];
for (const mau of HYP.scenarios) {
  const r = simulate(mau, HYP.cases.central);
  out.push(`| ${mau.toLocaleString('fr-FR')} | ${eur(r.revenue)} | ${eur(r.totalCosts)} | **${eur(r.result)}** |`);
}
HYP.costs.data = saved;

// Seuil de rentabilité (cas central)
let be = null;
for (let mau = 100; mau <= 500_000; mau += 100) if (simulate(mau, HYP.cases.central).result >= 0) { be = mau; break; }
out.push(`\n**Seuil de rentabilité mensuel (cas central, coûts fixes inclus) : ~${be ? be.toLocaleString('fr-FR') : '> 500 000'} MAU.** Il dépend fortement du coût réel de la licence de données (devis non obtenu).`);
const c = simulate(100_000, HYP.cases.central);
out.push(`\nExemple à 100 000 MAU (central) : commissions des stores ≈ ${eur(c.storeFees)}/mois ; coût IA ≈ ${eur(c.costs.ai)}/mois.`);
console.log(out.join('\n'));
