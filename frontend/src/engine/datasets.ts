/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface PreloadedDatasetDef {
  id: string;
  name: string;
  domain: string;
  description: string;
  recommendedTarget: string;
  taskType: 'classification_binary' | 'classification_multiclass' | 'regression';
  generate: () => Record<string, any>[];
}

/**
 * Generates the authentic Bank Fraud dataset with all 14 columns from TP1
 */
export function generateBankFraudDataset(count: number = 250): Record<string, any>[] {
  const devices = ['iPhone', 'Samsung_Android', 'Windows_PC', 'MacBook', 'Linux', 'Inconnu'];
  const categories = ['alimentation', 'electronique', 'voyage', 'jeux_hasard', 'luxe', 'services', 'habillement'];
  const moyens = ['carte', 'virement_instantane', 'cheque', 'sans_contact'];
  const canaux = ['mobile', 'web', 'agence', 'dab'];
  const devises = ['MAD', 'EUR', 'USD'];
  const types = ['paiement_ligne', 'retrait_dab', 'virement', 'transfert'];
  const lieux = ['Casablanca', 'Rabat', 'Tanger', 'Marrakech', 'Fès', 'Paris', 'Madrid'];

  const rows: Record<string, any>[] = [];

  for (let i = 1; i <= count; i++) {
    // 4.5% fraud rate (highly imbalanced)
    const isFraud = i % 22 === 0 || i % 47 === 0 ? 1 : 0;
    const clientId = `CLI_${100 + (i % 60)}`;
    const txId = `TXN_${10000 + i}`;

    const hourInt = isFraud
      ? (Math.random() > 0.4 ? Math.floor(Math.random() * 4) + 1 : Math.floor(Math.random() * 24)) // frauds often at 1am-4am
      : Math.floor(Math.random() * 15) + 8; // regular 8am - 11pm

    const hourStr = `${String(hourInt).padStart(2, '0')}:${String(Math.floor(Math.random() * 60)).padStart(2, '0')}:00`;
    const day = (i % 28) + 1;
    const dateStr = `2024-03-${String(day).padStart(2, '0')}`;

    // Montant: normal ~ 150 to 3500 MAD, fraud often > 15000 MAD or anomalies
    let montant: number | null = 0;
    if (i === 12) {
      montant = -150.0; // Negative anomaly for investigation (as requested in TP)
    } else if (i === 35) {
      montant = 0.0; // Zero amount anomaly
    } else if (i === 42 || i === 89) {
      montant = null; // Missing values for testing imputation
    } else if (isFraud) {
      montant = Number((12000 + Math.random() * 45000).toFixed(2));
    } else {
      montant = Number((50 + Math.random() * 2800).toFixed(2));
    }

    const devise = isFraud && Math.random() > 0.5 ? 'EUR' : devises[i % devises.length];
    const cat = isFraud ? (Math.random() > 0.5 ? 'jeux_hasard' : 'luxe') : categories[i % categories.length];
    const canal = isFraud ? (Math.random() > 0.6 ? 'web' : 'mobile') : canaux[i % canaux.length];
    const lieu = isFraud && Math.random() > 0.5 ? 'Madrid' : lieux[i % lieux.length];
    const device = devices[i % devices.length];
    const moyen = isFraud ? 'carte' : moyens[i % moyens.length];
    const typeTx = types[i % types.length];

    // Score risque: 0.01 to 0.99
    let scoreRisque: number | null = isFraud
      ? Number((0.72 + Math.random() * 0.26).toFixed(2))
      : Number((0.05 + Math.random() * 0.35).toFixed(2));

    if (i === 18) scoreRisque = null; // missing test

    rows.push({
      transaction_id: txId,
      client_id: clientId,
      date: dateStr,
      heure: hourStr,
      montant,
      devise,
      type_transaction: typeTx,
      lieu,
      canal,
      moyen_paiement: moyen,
      categorie_commerce: cat,
      device_utilise: device,
      score_risque_client: scoreRisque,
      is_fraud: isFraud
    });
  }

  return rows;
}

/**
 * Generates HR Employee Attrition dataset (Independent domain, section 16.5)
 */
export function generateHRDataset(count: number = 200): Record<string, any>[] {
  const depts = ['Ventes', 'R&D', 'Ressources Humaines', 'Marketing', 'Finance'];
  const satis = ['Faible', 'Moyen', 'Élevé', 'Très Élevé'];

  const rows: Record<string, any>[] = [];
  for (let i = 1; i <= count; i++) {
    const age = 22 + (i % 38);
    const dept = depts[i % depts.length];
    const satisfaction = satis[i % satis.length];
    const anneesAnciennete = Math.floor(age / 5) + (i % 6);
    const heuresSupp = i % 3 === 0 ? 'Oui' : 'Non';

    const isAttrition = (heuresSupp === 'Oui' && (satisfaction === 'Faible' || age < 30)) || i % 7 === 0 ? 'Oui' : 'Non';
    const salaire = Number((3500 + (age - 22) * 250 + (i % 5) * 600).toFixed(2));
    const distanceKm = Number((2 + (i % 35) * 1.4).toFixed(1));

    rows.push({
      employee_id: `EMP_${2000 + i}`,
      age,
      departement: dept,
      salaire_mensuel: i === 25 ? null : salaire,
      annees_anciennete: anneesAnciennete,
      satisfaction_travail: satisfaction,
      heures_supplementaires: heuresSupp,
      distance_domicile_km: distanceKm,
      attrition: isAttrition
    });
  }
  return rows;
}

/**
 * Generates Telecom Customer Churn dataset
 */
export function generateChurnDataset(count: number = 200): Record<string, any>[] {
  const forfaits = ['Fibre_Optique', 'ADSL', '4G_5G_Mobile', 'Bundle_Triple'];
  const contrats = ['Mensuel', '1_An', '2_Ans'];

  const rows: Record<string, any>[] = [];
  for (let i = 1; i <= count; i++) {
    const contrat = contrats[i % contrats.length];
    const forfait = forfaits[i % forfaits.length];
    const dureeMois = (i % 60) + 1;
    const facture = Number((19.99 + (i % 8) * 12.5).toFixed(2));
    const reclamations = i % 4 === 0 ? Math.floor(Math.random() * 4) + 2 : Math.floor(Math.random() * 2);

    const isChurn = (contrat === 'Mensuel' && reclamations >= 2) || i % 6 === 0 ? 1 : 0;

    rows.push({
      customer_id: `CUST_${8000 + i}`,
      duree_contrat_mois: dureeMois,
      type_forfait: forfait,
      engagement: contrat,
      montant_facture: i === 14 ? null : facture,
      nb_reclamations: reclamations,
      go_consommes: Number((15 + (i % 250) * 1.8).toFixed(1)),
      churn: isChurn
    });
  }
  return rows;
}

/**
 * Generates Real Estate Price Regression dataset (Continuous target)
 */
export function generateRealEstateDataset(count: number = 200): Record<string, any>[] {
  const quartiers = ['Centre_Ville', 'Agdal', 'Gauthier', 'Palmier', 'Hay_Riad', 'Bourgogne'];

  const rows: Record<string, any>[] = [];
  for (let i = 1; i <= count; i++) {
    const surface = 45 + (i % 160) + Math.floor(Math.random() * 15);
    const chambres = Math.max(1, Math.floor(surface / 35));
    const sdb = Math.max(1, Math.floor(chambres * 0.7));
    const annee = 1990 + (i % 34);
    const quartier = quartiers[i % quartiers.length];
    const garage = i % 2 === 0 ? 'Oui' : 'Non';

    // Target: price in thousands of DH / EUR
    const basePrice = surface * 11000 + chambres * 45000 + (annee - 1990) * 5000;
    const quartierBonus = quartier === 'Centre_Ville' ? 150000 : quartier === 'Hay_Riad' ? 180000 : 50000;
    const prix = Math.round(basePrice + quartierBonus + (Math.random() * 40000 - 20000));

    rows.push({
      bien_id: `PROP_${5000 + i}`,
      surface_m2: surface,
      nb_chambres: chambres,
      nb_salles_de_bain: sdb,
      annee_construction: annee,
      quartier,
      presence_garage: garage,
      score_etat: Number((3 + (i % 3) * 0.8).toFixed(1)),
      prix_vente: prix
    });
  }
  return rows;
}

/**
 * Generates an Edge-case Synthetic dataset to verify all rule limits and security guards
 */
export function generateSyntheticEdgeCases(): Record<string, any>[] {
  const rows: Record<string, any>[] = [];
  for (let i = 1; i <= 100; i++) {
    rows.push({
      code_id: `ID_${i}`,
      colonne_constante: 'VALEUR_FIXE',
      colonne_vide: null,
      valeurs_negatives: i % 5 === 0 ? -Math.abs(i * 10) : i * 15,
      extreme_skew: Math.pow(i, 3), // severe right skewness
      missing_heavy: i > 35 ? null : i, // 65% missingness
      modalites_rares: i === 1 ? 'ULTRA_RARE_A' : i === 2 ? 'ULTRA_RARE_B' : 'CLASSE_COMMUNE',
      texte_libre: `Ceci est une description textuelle détaillée d'observation numéro ${i} pour tester le découpage en texte libre.`,
      target_synthetique: i % 2 === 0 ? 'Classe_A' : 'Classe_B'
    });
  }
  return rows;
}

/**
 * Generates an Industrial IoT Sensor Time Series dataset (Date/Timestamp Index, Exigence 16)
 */
export function generateTimeSeriesDataset(count: number = 200): Record<string, any>[] {
  const rows: Record<string, any>[] = [];
  const baseTime = new Date('2024-03-01T00:00:00Z').getTime();

  for (let i = 0; i < count; i++) {
    const timestamp = new Date(baseTime + i * 3600 * 1000).toISOString();
    const isAnomaly = i % 25 === 0 || i % 43 === 0;

    const temp = isAnomaly
      ? Number((38.5 + Math.random() * 8.0).toFixed(2))
      : Number((22.0 + Math.random() * 5.5 + Math.sin(i / 12) * 3).toFixed(2));

    const vibration = isAnomaly
      ? Number((280 + Math.random() * 150).toFixed(1))
      : Number((95 + Math.random() * 35).toFixed(1));

    const pressure = isAnomaly
      ? Number((5.5 + Math.random() * 2.2).toFixed(2))
      : Number((3.1 + Math.random() * 0.5).toFixed(2));

    const battery = Math.max(10, Math.round(100 - (i / count) * 45 - Math.random() * 5));

    rows.push({
      timestamp,
      temperature_celsius: temp,
      vibration_hz: vibration,
      pression_bar: pressure,
      batterie_pourcent: battery,
      alerte_maintenance: isAnomaly ? 1 : 0
    });
  }
  return rows;
}

/**
 * Generates a Purely Categorical Survey dataset (100% qualitative columns, Exigence 16)
 */
export function generateSurveyCategoricalDataset(count: number = 200): Record<string, any>[] {
  const tranchesAge = ['18-25 ans', '26-35 ans', '36-50 ans', '50+ ans'];
  const etudes = ['Bac', 'Licence', 'Master', 'Doctorat'];
  const secteurs = ['Technologie', 'Santé', 'Finance', 'Éducation', 'Commerce', 'Industrie'];
  const satisfactions = ['Faible', 'Moyenne', 'Élevée'];
  const canaux = ['Application Mobile', 'Portail Web', 'Support Téléphonique', 'Email'];
  const avis = ['Favorable', 'Neutre', 'Défavorable'];

  const rows: Record<string, any>[] = [];
  for (let i = 0; i < count; i++) {
    const age = tranchesAge[i % tranchesAge.length];
    const etude = etudes[(i * 2 + 1) % etudes.length];
    const secteur = secteurs[(i * 3 + 2) % secteurs.length];
    const sat = satisfactions[(i + (secteur === 'Technologie' ? 2 : 0)) % satisfactions.length];
    const canal = canaux[(i * 4 + 1) % canaux.length];
    
    // Target multiclasse avis_recommandation
    let target = avis[i % avis.length];
    if (sat === 'Élevée') target = Math.random() > 0.3 ? 'Favorable' : 'Neutre';
    else if (sat === 'Faible') target = Math.random() > 0.3 ? 'Défavorable' : 'Neutre';

    rows.push({
      tranche_age: age,
      niveau_etudes: etude,
      secteur_activite: secteur,
      satisfaction_service: sat,
      canal_interaction: canal,
      avis_recommandation: target
    });
  }
  return rows;
}

export const PRELOADED_DATASETS: PreloadedDatasetDef[] = [
  {
    id: 'bank_fraud',
    name: 'TP Fraude Bancaire (14 Variables Complètes)',
    domain: 'Finance & Banque (TP Master)',
    description: 'Dataset officiel du TP avec les 14 colonnes (transaction_id, montant, devise, score_risque, etc.) et fort déséquilibre de classes.',
    recommendedTarget: 'is_fraud',
    taskType: 'classification_binary',
    generate: () => generateBankFraudDataset(250)
  },
  {
    id: 'iot_time_series',
    name: 'IoT Industriel & Séries Temporelles (Exigence 16)',
    domain: 'Industrie 4.0 & Capteurs',
    description: 'Structure avec date/timestamp en index temporel, composantes cycliques sin/cos, vibration, pression et alerte de maintenance.',
    recommendedTarget: 'alerte_maintenance',
    taskType: 'classification_binary',
    generate: () => generateTimeSeriesDataset(200)
  },
  {
    id: 'survey_categorical',
    name: 'Enquête & 100% Variables Catégorielles (Exigence 16)',
    domain: 'Sociologie & Étude de Marché',
    description: 'Structure 100% qualitative sans aucune variable numérique continue, avec target multiclasse (Favorable, Neutre, Défavorable).',
    recommendedTarget: 'avis_recommandation',
    taskType: 'classification_multiclass',
    generate: () => generateSurveyCategoricalDataset(200)
  },
  {
    id: 'hr_attrition',
    name: 'RH & Attrition des Salariés (Dataset Indépendant)',
    domain: 'Ressources Humaines',
    description: 'Structure indépendante validant la généricité absolue de SmartPrep AI. Prédit le départ des employés.',
    recommendedTarget: 'attrition',
    taskType: 'classification_binary',
    generate: () => generateHRDataset(200)
  },
  {
    id: 'telecom_churn',
    name: 'Télécom & Résiliation Client (Churn)',
    domain: 'Marketing & CRM',
    description: 'Analyse comportementale client, services, réclamations et prédiction de résiliation.',
    recommendedTarget: 'churn',
    taskType: 'classification_binary',
    generate: () => generateChurnDataset(200)
  },
  {
    id: 'real_estate',
    name: 'Immobilier & Estimation de Prix (Régression)',
    domain: 'Immobilier',
    description: 'Cas de régression supervisée avec variable cible continue prix_vente (SMOTE automatiquement désactivé).',
    recommendedTarget: 'prix_vente',
    taskType: 'regression',
    generate: () => generateRealEstateDataset(200)
  },
  {
    id: 'synthetic_edge',
    name: 'Contrôle Qualité & Cas Limites Synthétiques',
    domain: 'Tests de Robustesse',
    description: 'Colonnes vides, constantes, asymétries cubiques, valeurs négatives et modalités uniques.',
    recommendedTarget: 'target_synthetique',
    taskType: 'classification_binary',
    generate: () => generateSyntheticEdgeCases()
  }
];
