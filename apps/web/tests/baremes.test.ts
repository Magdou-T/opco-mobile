// Dates de vérification par valeur et année des barèmes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { applyVarianteBranche, CHANGEMENTS_OPCO, EMBEDDED_OPCOS } from '@opco/core';
import { montantAvecUnite, trierParNom } from '../src/lib/fiche';
import { ANNEE_DES_BAREMES, anneeDuBareme, dateDeLaNote, dateDeLaValeur, enAttenteDuBaremeSuivant, lignesDuComparatif, COLONNES_COMPARATIF, branchesPubliees, echeancesPubliees, VARIANTES_SANS_PAGE, csvDesBaremes, champCsv, ANNEE_DU_REFERENTIEL, changementsAffiches, libelleDuChamp, avisSansPage, cheminDeLaBranche, exempleDeCalcul, alertesDeLaPageDeBranche, casesDuComparatif, dateDeLaBranche, datesDesPostesDeLaBranche } from '../src/lib/baremes';
import { INSECABLE } from '../src/lib/insecable';
import { ID_EDITEUR, noeudJeuDeDonnees } from '../src/lib/donnees-structurees';

test('dateDeLaNote prend la plus récente', () => {
  assert.equal(dateDeLaNote('Extrait. (vérifié le 2026-10-05 ; relu le 2026-11-27).'), '2026-11-27');
  assert.equal(dateDeLaNote('Plafond (relu en ligne le 19/11/2026)'), '2026-11-19');
  assert.equal(dateDeLaNote('Sans mention.'), null);
  assert.equal(dateDeLaNote(undefined), null);
});
test('dateDeLaNote lit les mentions réelles des données', () => {
  assert.equal(dateDeLaNote('R. (vérifié le 2026-11-27, page mise à jour le 20/10/2026)'), '2026-11-27');
  assert.equal(dateDeLaNote('R. (vérifié le 2026-10-05 ; relu le 2026-10-08 puis le 2026-11-27, page mise à jour le 19/10/2026 : « Suspension (PDC) »)'), '2026-11-27');
  assert.equal(dateDeLaNote('Le 2026-12-31 est cité hors mention.'), null);
});
test('dateDeLaValeur se replie sur la date de l’OPCO, puis sur rien', () => {
  assert.equal(dateDeLaValeur({ note: 'x' }, { derniere_verification: '2026-10-05' }), '2026-10-05');
  assert.equal(dateDeLaValeur({ note: 'x (vérifié le 2026-11-27)' }, { derniere_verification: '2026-10-05' }), '2026-11-27');
  assert.equal(dateDeLaValeur(null, {}), null);
});
test('chaque OPCO a une année de barème', () => {
  // Constructys a publié ses modalités 2027 le 17/12/2026 ; Uniformation a publié ses critères 2027 le 04/12/2026 ; les neuf autres OPCO gardent leur barème 2026.
  for (const o of EMBEDDED_OPCOS) assert.equal(anneeDuBareme(o.slug), ['constructys', 'uniformation'].includes(o.slug) ? 2027 : 2026);
  assert.equal(Object.keys(ANNEE_DES_BAREMES).length, EMBEDDED_OPCOS.length);
  assert.equal(enAttenteDuBaremeSuivant('akto', new Date('2026-12-31')), false);
  assert.equal(enAttenteDuBaremeSuivant('akto', new Date('2027-01-02')), true);
});

const AUJOURDHUI = new Date('2026-12-01');
test('11 lignes, une par OPCO, triées par nom', () => {
  const l = lignesDuComparatif(EMBEDDED_OPCOS, AUJOURDHUI);
  assert.equal(l.length, 11);
  assert.deepEqual(l.map((x) => x.nom), trierParNom(EMBEDDED_OPCOS).map((o) => o.name));
});
test('OPCO EP : coût inter « Selon branche », jamais 0 € ni null', () => {
  const ep = lignesDuComparatif(EMBEDDED_OPCOS, AUJOURDHUI).find((x) => x.slug === 'opco-ep')!;
  assert.equal(ep.cases.cout_horaire_inter.texte, 'Selon branche');
  for (const c of Object.values(ep.cases)) assert.doesNotMatch(c.texte, /^(0 €|null|undefined|)$/);
});
test('chaque case chiffrée a une source', () => {
  for (const l of lignesDuComparatif(EMBEDDED_OPCOS, AUJOURDHUI))
    for (const [cle, c] of Object.entries(l.cases)) if (cle !== 'delai_validation' && /\d/.test(c.texte)) assert.ok(c.source, `${l.slug} ${c.texte}`);
});
test('sept colonnes, chaque ligne a une case par colonne, jamais de texte vide ni « null »', () => {
  assert.equal(COLONNES_COMPARATIF.length, 7);
  for (const l of lignesDuComparatif(EMBEDDED_OPCOS, AUJOURDHUI)) {
    assert.equal(l.annee, ['constructys', 'uniformation'].includes(l.slug) ? 2027 : 2026);
    assert.equal(l.enAttente, false);
    for (const { cle } of COLONNES_COMPARATIF) {
      const c = l.cases[cle];
      assert.ok(c, `${l.slug} ${cle}`);
      assert.doesNotMatch(c.texte, /null|undefined|\[object/, `${l.slug} ${cle}`);
      assert.notEqual(c.texte.trim(), '', `${l.slug} ${cle}`);
    }
  }
});
test('Constructys : forfait de 8 % repris dans les frais annexes, avec sa source et sa date', () => {
  const c = lignesDuComparatif(EMBEDDED_OPCOS, AUJOURDHUI).find((x) => x.slug === 'constructys')!;
  assert.match(c.cases.frais_annexes.texte, /8 %/);
  assert.ok(c.cases.frais_annexes.source);
  assert.match(c.cases.frais_annexes.date ?? '', /^\d{4}-\d{2}-\d{2}$/);
});
test('comparatif : en attente dès 2027', () => {
  const lignes = lignesDuComparatif(EMBEDDED_OPCOS, new Date('2027-01-02'));
  assert.ok(lignes.filter((l) => !['constructys', 'uniformation'].includes(l.slug)).every((l) => l.enAttente));
  assert.ok(lignes.filter((l) => ['constructys', 'uniformation'].includes(l.slug)).every((l) => !l.enAttente));
});
test('comparatif : « non publié » seulement pour une valeur non exacte', () => {
  const l = lignesDuComparatif(EMBEDDED_OPCOS, AUJOURDHUI);
  const afdas = l.find((x) => x.slug === 'afdas')!;
  assert.doesNotMatch(afdas.cases.prise_en_charge_salaires.texte, /non publié/);
  assert.equal(afdas.cases.prise_en_charge_salaires.texte, 'sans montant fixe');
  const o2i = l.find((x) => x.slug === 'opco2i')!;
  assert.equal(o2i.cases.prise_en_charge_salaires.texte, 'non publié');
  for (const x of l) for (const c of Object.values(x.cases)) if (c.texte === 'non publié') assert.ok(c.confiance != null && c.confiance !== 'exact', x.slug);
});
test('comparatif : frais annexes selon la branche ou sans montant fixe', () => {
  const l = lignesDuComparatif(EMBEDDED_OPCOS, AUJOURDHUI);
  const frais = (slug: string) => l.find((x) => x.slug === slug)!.cases.frais_annexes;
  assert.equal(frais('afdas').texte, 'sans montant fixe');
  assert.equal(frais('afdas').confiance, 'exact');
  for (const slug of ['akto', 'opco-ep', 'opcommerce']) {
    assert.equal(frais(slug).texte, 'Selon branche', slug);
    assert.equal(frais(slug).confiance, 'depends_on_branche', slug);
    assert.ok(frais(slug).source, slug);
  }
  assert.match(frais('opco-sante').texte, /^Hébergement/);
});

test("37 pages de branche, aucune pour l'enveloppe AKTO épuisée", () => {
  // 37 depuis le 01/01/2027 : coopératives de consommateurs (Opcommerce, IDCC 3205).
  const b = branchesPubliees(EMBEDDED_OPCOS);
  assert.equal(b.length, 37);
  assert.ok(!b.some((x) => VARIANTES_SANS_PAGE.includes(x.variante.id)));
  for (const id of VARIANTES_SANS_PAGE) assert.ok(EMBEDDED_OPCOS.some((o) => o.variantes_branche?.some((v) => v.id === id)));
  assert.equal(new Set(b.map((x) => x.chemin)).size, 37);
});
test("titre sans numéro d'IDCC, même pour le bâtiment", () => {
  const bat = branchesPubliees(EMBEDDED_OPCOS).find((x) => x.variante.id === 'batiment')!;
  assert.equal(bat.variante.idcc.length > 10, true);
  assert.doesNotMatch(bat.titre, /IDCC|\d{4}\)/);
  assert.match(bat.titre, /: barème Constructys 2027$/);
});
test('échéances : 5 au 30/11/2026, chez 4 OPCO', () => {
  const e = echeancesPubliees(EMBEDDED_OPCOS);
  assert.equal(e.length, 4);
  assert.equal(e.reduce((n, g) => n + g.alertes.length, 0), 5);
});

test('CSV : BOM, séparateur point-virgule, 1 + 11 + 37 lignes', () => {
  const csv = csvDesBaremes(EMBEDDED_OPCOS, new Date('2026-12-01'));
  assert.equal(csv.charCodeAt(0), 0xfeff);
  assert.equal(csv.trimEnd().split('\r\n').length, 49);
  assert.match(csv.split('\r\n')[0], /^\uFEFFopco;branche;idcc;annee;/);
});
/** Lignes du CSV découpées en champs (RFC 4180 : champ entre guillemets doublés ou champ simple). */
function lignesCsv(): string[][] {
  const csv = csvDesBaremes(EMBEDDED_OPCOS, new Date('2026-12-01'));
  return csv
    .replace(/^﻿/, '')
    .trimEnd()
    .split('\r\n')
    .map((l) => [...l.matchAll(/("(?:[^"]|"")*"|[^;]*)(?:;|$)/g)].map((m) => m[1].replace(/^"([\s\S]*)"$/, '$1').replace(/""/g, '"')).slice(0, 13));
}
test('CSV, ligne de branche : OPCO EP coiffure à 25 €/h, jamais « Selon branche » sur une ligne de branche', () => {
  const [entete, ...lignes] = lignesCsv();
  const col = (nom: string) => entete.indexOf(nom);
  const coiffure = lignes.find((l) => l[col('opco')] === 'OPCO EP' && /^Coiffure/.test(l[col('branche')]))!;
  assert.ok(coiffure);
  assert.equal(coiffure[col('Coût horaire inter-entreprises')], montantAvecUnite(25, '€/h'));
  assert.equal(coiffure[col('Coût horaire inter-entreprises')].replace(/\s/g, ' '), '25 €/h');
  // Le coût intra, que l'OPCO renvoie aux branches et que la branche ne fixe pas : « non publié ».
  assert.equal(coiffure[col('Coût horaire intra-entreprise')], 'non publié');
  const deBranche = lignes.filter((l) => l[col('branche')] !== '');
  assert.equal(deBranche.length, 37);
  for (const l of deBranche) assert.ok(!l.join(';').includes('Selon branche'), l.slice(0, 2).join(' '));
  // Les lignes d'OPCO gardent « Selon branche ».
  assert.ok(lignes.some((l) => l[col('branche')] === '' && l.includes('Selon branche')));
});
test('comparatif par branche : un poste que la branche fixe « selon branche » sans montant s’écrit « non publié », comme sur sa page', () => {
  const eclat = BRANCHE('eclat');
  assert.equal(eclat.variante.prise_en_charge_salaires?.confidence, 'depends_on_branche');
  const cases = casesDuComparatif(applyVarianteBranche(eclat.opco, eclat.variante), 'branche');
  assert.equal(cases.prise_en_charge_salaires.texte, 'non publié');
  assert.equal(casesDuComparatif(eclat.opco).prise_en_charge_salaires.texte, 'Selon branche');
});
test('Constructys : le plafond des moins de 11 salariés suit le coût inter général quand il diffère', () => {
  const constructys = EMBEDDED_OPCOS.find((o) => o.slug === 'constructys')!;
  const petite = constructys.plafonds_par_taille!.find((p) => p.taille === 'less_11')!;
  assert.notEqual(petite.cout_horaire_max, constructys.cout_horaire_inter.value);
  const attendu = `${montantAvecUnite(constructys.cout_horaire_inter.value!, '€/h')}${INSECABLE}; moins de 11${INSECABLE}salariés${INSECABLE}: ${montantAvecUnite(petite.cout_horaire_max!, '€/h')}`;
  const ligne = lignesDuComparatif(EMBEDDED_OPCOS, AUJOURDHUI).find((x) => x.slug === 'constructys')!;
  assert.equal(ligne.cases.cout_horaire_inter.texte, attendu);
  assert.equal(ligne.cases.cout_horaire_inter.texte.replace(/\s/g, ' '), '19 €/h ; moins de 11 salariés : 24 €/h');
  assert.equal(ligne.cases.cout_horaire_inter.confiance, 'exact');
  assert.ok(ligne.cases.cout_horaire_inter.source);
  // La branche Bâtiment, qui reprend ce barème, aussi (CSV) ; les autres OPCO, sans plafond distinct, gardent un seul montant.
  const [entete, ...lignes] = lignesCsv();
  const batiment = lignes.find((l) => l[entete.indexOf('branche')] === 'Bâtiment')!;
  assert.equal(batiment[entete.indexOf('Coût horaire inter-entreprises')], attendu);
  for (const l of lignesDuComparatif(EMBEDDED_OPCOS, AUJOURDHUI))
    if (l.slug !== 'constructys') assert.doesNotMatch(l.cases.cout_horaire_inter.texte, /moins de 11/, l.slug);
});
test('CSV : les champs à ; « » ou guillemets sont entre guillemets doublés', () => {
  assert.equal(champCsv('a;b'), '"a;b"');
  assert.equal(champCsv('dit "oui"'), '"dit ""oui"""');
  assert.equal(champCsv('ligne\nsuite'), '"ligne\nsuite"');
  assert.equal(champCsv('simple'), 'simple');
});

// --- Page /baremes-opco/ ------------------------------------------------------------------------------------------------

test('année du référentiel : la plus récente des barèmes', () => {
  assert.equal(ANNEE_DU_REFERENTIEL, Math.max(...Object.values(ANNEE_DES_BAREMES)));
  assert.equal(ANNEE_DU_REFERENTIEL, 2027);
});
test('Dataset sous Licence Ouverte avec le CSV', () => {
  const n = noeudJeuDeDonnees('2026-11-27');
  assert.equal(n['@type'], 'Dataset');
  assert.equal(n.license, 'https://www.etalab.gouv.fr/licence-ouverte-open-licence/');
  assert.match(JSON.stringify(n.distribution), /baremes-opco\.csv/);
  assert.deepEqual(n.distribution, [
    { '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: 'https://www.financementopco.fr/baremes-opco/baremes-opco.csv' },
  ]);
  assert.equal(n.url, 'https://www.financementopco.fr/baremes-opco/');
  assert.equal(n.dateModified, '2026-11-27');
  assert.deepEqual(n.creator, { '@id': ID_EDITEUR });
  assert.equal(n.isAccessibleForFree, true);
  assert.match(String(n.name), /2027/);
  // Google demande une description de 50 caractères au moins.
  assert.ok(String(n.description).length >= 50);
});
test('libellé d’un champ de données en français, repli lisible pour un champ inconnu', () => {
  assert.equal(libelleDuChamp('prise_en_charge_salaires'), 'Prise en charge des salaires');
  assert.equal(libelleDuChamp('cout_horaire_inter'), 'Coût horaire inter-entreprises');
  assert.equal(libelleDuChamp('frais_hebergement'), "Frais d'hébergement");
  assert.equal(libelleDuChamp('budget_annuel_max'), 'Budget annuel maximum');
  assert.equal(libelleDuChamp('champ_inconnu'), 'Champ inconnu');
});
test('changements affichés : OPCO, branche nommée et sa page, champ en clair', () => {
  const [hcr] = changementsAffiches(
    [
      {
        date_effet: '2026-10-21',
        opco: 'akto',
        branche: 'hcr',
        champ: 'prise_en_charge_salaires',
        avant: 'a',
        apres: 'b',
        source_url: 'https://www.akto.fr/x/',
        extrait: '« x »',
      },
    ],
    EMBEDDED_OPCOS,
  );
  assert.equal(hcr.opco.nom, 'AKTO');
  assert.equal(hcr.opco.slug, 'akto');
  assert.deepEqual(hcr.branche, { nom: 'Hôtels, cafés, restaurants (HCR)', chemin: '/opco/akto/hcr/' });
  assert.equal(hcr.champ, 'Prise en charge des salaires');
  assert.equal(hcr.dateEffet, '2026-10-21');
  // Barème général (branche nulle), branche sans page, OPCO ou branche inconnus : rien d'inventé.
  const [general, epuise, inconnue] = changementsAffiches(
    [
      { date_effet: '2026-10-21', opco: 'afdas', branche: null, champ: 'cout_horaire_inter', avant: 'a', apres: 'b', source_url: 'https://x.fr/', extrait: 'x' },
      { date_effet: '2026-10-21', opco: 'akto', branche: 'akto-pdc-2026-epuise', champ: 'cout_horaire_inter', avant: 'a', apres: 'b', source_url: 'https://x.fr/', extrait: 'x' },
      { date_effet: '2026-10-21', opco: 'akto', branche: 'nulle-part', champ: 'cout_horaire_inter', avant: 'a', apres: 'b', source_url: 'https://x.fr/', extrait: 'x' },
    ],
    EMBEDDED_OPCOS,
  );
  assert.equal(general.branche, null);
  assert.equal(general.opco.nom, 'AFDAS');
  assert.equal(epuise.branche?.chemin, null);
  assert.match(String(epuise.branche?.nom), /enveloppe PDC 2026 épuisée/);
  assert.deepEqual(inconnue.branche, { nom: 'nulle-part', chemin: null });
});
// --- Pages de branche ----------------------------------------------------------------------------------------------

const BRANCHE = (id: string) => branchesPubliees(EMBEDDED_OPCOS).find((x) => x.variante.id === id)!;

test('adresses des pages de branche : segments simples, aucune collision avec opengraph-image', () => {
  for (const b of branchesPubliees(EMBEDDED_OPCOS)) {
    const segments = b.chemin.split('/').filter(Boolean);
    assert.equal(segments.length, 3, b.chemin);
    assert.equal(segments[0], 'opco');
    for (const s of segments) assert.match(s, /^[a-z0-9-]+$/, b.chemin);
    assert.notEqual(b.variante.id, 'opengraph-image');
  }
  for (const o of EMBEDDED_OPCOS) for (const v of o.variantes_branche ?? []) assert.notEqual(v.id, 'opengraph-image');
});
test("avis sans page : seule l'enveloppe AKTO épuisée", () => {
  const avis = avisSansPage(EMBEDDED_OPCOS);
  assert.deepEqual(
    avis.map((a) => [a.opco.slug, a.variante.id]),
    [['akto', 'akto-pdc-2026-epuise']],
  );
});
test('chemin de la branche : celui de branchesPubliees, null pour une variante sans page', () => {
  for (const b of branchesPubliees(EMBEDDED_OPCOS)) assert.equal(cheminDeLaBranche(b.opco, b.variante), b.chemin);
  const [{ opco, variante }] = avisSansPage(EMBEDDED_OPCOS);
  assert.equal(cheminDeLaBranche(opco, variante), null);
});
test('exemple de calcul tiré du moteur, jamais négatif', () => {
  for (const b of branchesPubliees(EMBEDDED_OPCOS)) {
    const e = exempleDeCalcul(b);
    if (e) { assert.ok(e.finance >= 0 && e.reste >= 0); assert.equal(e.finance + e.reste, e.coutHT); }
  }
});
test('coiffure (OPCO EP) : 14 h à 25 € HT/h', () => {
  const b = branchesPubliees(EMBEDDED_OPCOS).find((x) => x.variante.id === 'coiffure')!;
  assert.equal(exempleDeCalcul(b)?.coutHT, 350);
});
test("exemple : 14 h au plafond horaire qui s'applique à une entreprise de moins de 11 salariés", () => {
  const coiffure = exempleDeCalcul(BRANCHE('coiffure'))!;
  assert.deepEqual(coiffure, {
    heures: 14,
    coutHT: 350,
    finance: 350,
    reste: 0,
    hypotheses: `formation transverse de 14${INSECABLE}h, 1${INSECABLE}salarié, entreprise de moins de 11${INSECABLE}salariés, au coût horaire plafond`,
  });
  // Bâtiment : 24 € HT/h pour les moins de 11 salariés (19 € HT/h au-delà), le plafond que le moteur applique.
  assert.equal(exempleDeCalcul(BRANCHE('batiment'))?.coutHT, 336);
  assert.equal(exempleDeCalcul(BRANCHE('batiment'))?.finance, 336);
  // Barème dégressif de la branche (32 € HT/h jusqu'à 70 h) : appliqué par le moteur.
  assert.equal(exempleDeCalcul(BRANCHE('sport'))?.finance, 448);
  assert.equal(exempleDeCalcul(BRANCHE('organismes-de-formation'))?.coutHT, 840);
});
test('exemple : aucun quand la branche ne publie pas de plafond horaire (ou un plafond à 0, enveloppe épuisée)', () => {
  assert.equal(exempleDeCalcul(BRANCHE('bureaux-etudes-betic')), null);
  assert.equal(exempleDeCalcul(BRANCHE('restauration-rapide')), null);
  assert.equal(exempleDeCalcul(BRANCHE('eclat')), null);
  assert.equal(exempleDeCalcul(BRANCHE('commerces-detail-non-alimentaires')), null);
  const avecExemple = branchesPubliees(EMBEDDED_OPCOS).filter((b) => exempleDeCalcul(b) !== null);
  assert.equal(avecExemple.length, 23);
});
test("alertes de la page de branche : celles qui la visent et toutes celles de l'OPCO sans code IDCC, quel que soit leur type", () => {
  const types = (id: string) => alertesDeLaPageDeBranche(BRANCHE(id)).map((a) => a.type);
  assert.deepEqual(types('organismes-de-formation'), ['acces_restreint', 'fonds_epuises', 'dispositif_termine', 'changement_paiement', 'echeance', 'changement_paiement']);
  assert.deepEqual(types('hcr'), ['acces_restreint', 'dispositif_termine', 'changement_paiement', 'echeance', 'changement_paiement']);
  assert.deepEqual(types('batiment'), ['changement_criteres', 'changement_paiement', 'dispositif_non_confirme']);
  assert.deepEqual(types('sport'), ['acces_restreint']);
  assert.deepEqual(types('optique-lunetterie'), ['acces_restreint', 'echeance', 'echeance']);
  // L'Opcommerce : « services en ligne indisponibles » sur chaque page de ses branches.
  for (const b of branchesPubliees(EMBEDDED_OPCOS).filter((x) => x.opco.slug === 'opcommerce'))
    assert.ok(alertesDeLaPageDeBranche(b).some((a) => /services en ligne indisponibles/.test(a.branche)), b.chemin);
  // Règle générale : toute alerte sans code IDCC, plus celles qui visent un code de la branche ; aucune autre.
  for (const b of branchesPubliees(EMBEDDED_OPCOS)) {
    const attendues = (b.opco.alertes ?? []).filter((a) => a.idcc.length === 0 || a.idcc.some((c) => b.variante.idcc.includes(c)));
    assert.deepEqual(alertesDeLaPageDeBranche(b), attendues, b.chemin);
  }
});
test('date de la branche : mention finale de sa note, sinon celle de l’OPCO ; dates des postes à la suite', () => {
  assert.equal(dateDeLaBranche(BRANCHE('coiffure')), '2026-11-27');
  assert.equal(dateDeLaBranche(BRANCHE('sport')), '2026-10-05');
  const sport = BRANCHE('sport');
  assert.equal(dateDeLaBranche({ opco: { ...sport.opco, derniere_verification: '2026-01-02' }, variante: { ...sport.variante, note: 'Sans mention.' } }), '2026-01-02');
  const hcr = datesDesPostesDeLaBranche(BRANCHE('hcr'));
  // Salaires : la date de leur note (27/11) ; coût inter : la sienne (05/10).
  assert.equal(hcr.prise_en_charge_salaires, '2026-11-27');
  assert.equal(hcr.cout_horaire_inter, '2026-10-05');
  for (const b of branchesPubliees(EMBEDDED_OPCOS))
    for (const [cle, d] of Object.entries(datesDesPostesDeLaBranche(b))) assert.match(String(d), /^\d{4}-\d{2}-\d{2}$/, `${b.chemin} ${cle}`);
});

test('journal : la baisse du plafond horaire du Bâtiment (Constructys) après le changement AKTO HCR, du plus récent au plus ancien', () => {
  const lignes = changementsAffiches(CHANGEMENTS_OPCO, EMBEDDED_OPCOS);
  assert.deepEqual(
    lignes.map((l) => [l.dateEffet, l.opco.slug, l.branche?.chemin]),
    [
      ['2027-01-01', 'constructys', '/opco/constructys/travaux-publics/'],
      ['2027-01-01', 'constructys', '/opco/constructys/negoce-materiaux/'],
      ['2026-10-21', 'akto', '/opco/akto/hcr/'],
      ['2026-06-01', 'constructys', '/opco/constructys/batiment/'],
    ],
  );
  const batiment = lignes[3];
  assert.equal(batiment.champ, 'Coût horaire inter-entreprises');
  // L'extrait est celui de l'alerte que Constructys publie pour le Bâtiment, mot pour mot.
  const alerte = BRANCHE('batiment').opco.alertes!.find((a) => a.type === 'changement_criteres' && a.idcc.includes('0007'))!;
  assert.equal(batiment.extrait, alerte.extrait);
  assert.equal(batiment.source, alerte.source_url);
});
test('le journal réel se lit en entier', () => {
  const lignes = changementsAffiches(CHANGEMENTS_OPCO, EMBEDDED_OPCOS);
  assert.equal(lignes.length, CHANGEMENTS_OPCO.length);
  for (const l of lignes) {
    assert.ok(EMBEDDED_OPCOS.some((o) => o.slug === l.opco.slug));
    assert.doesNotMatch(l.champ, /_/);
  }
});

// --- Rendu (lecture des sources : les composants serveur ne s'exécutent qu'au build) ------------------------------------

const source = (chemin: string) => readFileSync(fileURLToPath(new URL(`../src/${chemin}`, import.meta.url)), 'utf8');

test('carte de branche (fiche OPCO) : la date de vérification de chaque poste, comme sur la page de la branche', () => {
  assert.match(source('components/opco/Branche.tsx'), /<BaremeDeLaBranche opco=\{opco\} variante=\{variante\} sigles=\{sigles\} dates=\{datesDesPostesDeLaBranche\(\{ opco, variante \}\)\} \/>/);
  assert.match(source('app/opco/[slug]/[branche]/page.tsx'), /const dates = datesDesPostesDeLaBranche\(b\);/);
});
test("page de branche : l'exemple dit qu'au-dessus du plafond la différence reste à la charge de l'entreprise", () => {
  assert.match(source('app/opco/[slug]/[branche]/page.tsx'), /Au-dessus de ce plafond, la différence reste à votre charge\./);
});
test("accueil, aperçu des barèmes : étiquette de fiabilité et date de vérification de chaque ligne, rien d'autre promis", () => {
  const accueil = source('app/page.tsx');
  assert.match(accueil, /<ConfidenceBadge confidence=\{valeur\.confiance\} \/>/);
  assert.match(accueil, /vérifié le <time dateTime=\{l\.verifieLe\}>\{dateFr\(l\.verifieLe\)\}<\/time>/);
  assert.doesNotMatch(accueil, /compétences, chacun avec sa source et sa date/);
  // Les montants estimés de l'aperçu portent bien une fiabilité à afficher.
  const apercu = lignesDuComparatif(EMBEDDED_OPCOS, AUJOURDHUI).filter((l) => /\d/.test(l.cases.cout_horaire_inter.texte)).slice(0, 4);
  for (const l of apercu) {
    assert.ok(l.verifieLe, l.slug);
    if (/\d/.test(l.cases.cout_horaire_inter.texte)) assert.ok(l.cases.cout_horaire_inter.confiance, l.slug);
  }
});
