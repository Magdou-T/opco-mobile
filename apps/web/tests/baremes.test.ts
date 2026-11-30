// Dates de vérification par valeur et année des barèmes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHANGEMENTS_OPCO, EMBEDDED_OPCOS } from '@opco/core';
import { trierParNom } from '../src/lib/fiche';
import { ANNEE_DES_BAREMES, anneeDuBareme, dateDeLaNote, dateDeLaValeur, enAttenteDuBaremeSuivant, lignesDuComparatif, COLONNES_COMPARATIF, branchesPubliees, echeancesPubliees, VARIANTES_SANS_PAGE, csvDesBaremes, champCsv, ANNEE_DU_REFERENTIEL, changementsAffiches, libelleDuChamp, avisSansPage, cheminDeLaBranche, exempleDeCalcul, alertesDeLaPageDeBranche } from '../src/lib/baremes';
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
  for (const o of EMBEDDED_OPCOS) assert.equal(anneeDuBareme(o.slug), 2026);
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
    assert.equal(l.annee, 2026);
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
  assert.ok(lignesDuComparatif(EMBEDDED_OPCOS, new Date('2027-01-02')).every((l) => l.enAttente));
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

test("36 pages de branche, aucune pour l'enveloppe AKTO épuisée", () => {
  const b = branchesPubliees(EMBEDDED_OPCOS);
  assert.equal(b.length, 36);
  assert.ok(!b.some((x) => VARIANTES_SANS_PAGE.includes(x.variante.id)));
  for (const id of VARIANTES_SANS_PAGE) assert.ok(EMBEDDED_OPCOS.some((o) => o.variantes_branche?.some((v) => v.id === id)));
  assert.equal(new Set(b.map((x) => x.chemin)).size, 36);
});
test("titre sans numéro d'IDCC, même pour le bâtiment", () => {
  const bat = branchesPubliees(EMBEDDED_OPCOS).find((x) => x.variante.id === 'batiment')!;
  assert.equal(bat.variante.idcc.length > 10, true);
  assert.doesNotMatch(bat.titre, /IDCC|\d{4}\)/);
  assert.match(bat.titre, /: barème Constructys 2026$/);
});
test('échéances : 5 au 30/11/2026, chez 4 OPCO', () => {
  const e = echeancesPubliees(EMBEDDED_OPCOS);
  assert.equal(e.length, 4);
  assert.equal(e.reduce((n, g) => n + g.alertes.length, 0), 5);
});

test('CSV : BOM, séparateur point-virgule, 1 + 11 + 36 lignes', () => {
  const csv = csvDesBaremes(EMBEDDED_OPCOS, new Date('2026-12-01'));
  assert.equal(csv.charCodeAt(0), 0xfeff);
  assert.equal(csv.trimEnd().split('\r\n').length, 48);
  assert.match(csv.split('\r\n')[0], /^\uFEFFopco;branche;idcc;annee;/);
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
  assert.equal(ANNEE_DU_REFERENTIEL, 2026);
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
  assert.match(String(n.name), /2026/);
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
    hypotheses: `formation transverse de 14${INSECABLE}h, 1${INSECABLE}salarié, entreprise de moins de 11${INSECABLE}salariés`,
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
  assert.equal(avecExemple.length, 22);
});
test('alertes de la page de branche : celles qui la visent et les échéances de toutes les branches', () => {
  const types = (id: string) => alertesDeLaPageDeBranche(BRANCHE(id)).map((a) => a.type);
  assert.deepEqual(types('organismes-de-formation'), ['fonds_epuises', 'echeance']);
  assert.deepEqual(types('hcr'), ['echeance']);
  assert.deepEqual(types('batiment'), ['changement_criteres']);
  assert.deepEqual(types('sport'), []);
  assert.deepEqual(types('optique-lunetterie'), ['echeance', 'echeance']);
});

test('le journal réel se lit en entier', () => {
  const lignes = changementsAffiches(CHANGEMENTS_OPCO, EMBEDDED_OPCOS);
  assert.equal(lignes.length, CHANGEMENTS_OPCO.length);
  for (const l of lignes) {
    assert.ok(EMBEDDED_OPCOS.some((o) => o.slug === l.opco.slug));
    assert.doesNotMatch(l.champ, /_/);
  }
});
