// Montant express de l'accueil : identification de l'OPCO (Table SIRET-OPCO, sinon convention collective) et montant
// donné par le vrai `calculateFunding` sur les barèmes embarqués. Valeurs attendues calculées le 30/11/2026.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseResultatRechercheEntreprises } from '@opco/core';
import type { EntrepriseInfo } from '@opco/core';
import { identifierOpco, libelleDeConvention, montantExpress, typeDistingue } from '../src/lib/montant-express';
import type { SaisieMontantExpress } from '../src/lib/montant-express';

const HCR: Omit<SaisieMontantExpress, 'type'> = { entreprise: null, siret: null, idcc: '1979', siro: null, heures: 35, cout: 2100 };
const DECEMBRE = new Date('2026-12-01T12:00:00Z');

const FIXTURE = (
  JSON.parse(readFileSync(new URL('./fixtures/recherche-entreprises.json', import.meta.url), 'utf8')) as { results: Record<string, unknown>[] }
).results;
/** Une entreprise réelle de la fixture, rattachée à la convention HCR, avec la tranche donnée. */
const entrepriseHcr = (tailleSuggeree: EntrepriseInfo['tailleSuggeree']): EntrepriseInfo => ({
  ...parseResultatRechercheEntreprises(FIXTURE[0]),
  tailleSuggeree,
  idccs: ['1979'],
  idccSiege: ['1979'],
});

describe('montantExpress : montant', () => {
  test('AKTO HCR, 35 h, 2 100 € HT, transverse : 875 € pris en charge, 1 225 € à charge, 490 € de salaires', () => {
    const r = montantExpress({ ...HCR, type: 'transverse' }, DECEMBRE);
    assert.equal(r.type, 'montant');
    if (r.type !== 'montant') return;
    assert.deepEqual(r.opco, { slug: 'akto', nom: 'AKTO' });
    assert.equal(r.branche, 'Hôtels, cafés, restaurants (HCR)');
    assert.deepEqual(r.pedagogie, { finance: 875, reste: 1225, confiance: 'exact' });
    assert.equal(r.salaires, 490);
    assert.equal(r.plafondHoraire, 25);
    assert.equal(r.cheminBareme, '/opco/akto/hcr/');
    assert.equal(r.source.url, 'https://www.akto.fr/regles-de-prise-en-charge-hotels-cafes-restaurants/');
    assert.equal(r.source.date, '2026-10-05');
    assert.equal(r.annee, 2026);
    assert.equal(r.enAttente, false);
    assert.match(r.hypotheses, /effectif inconnu/i);
    assert.match(r.hypotheses, /transverse/);
    assert.match(r.hypotheses, /L'OPCO décide après étude de la demande\.$/);
    assert.match(r.certitude, /convention collective/);
    assert.equal(r.adresseSimulateur, '/simulateur/?idcc=1979&heures=35&cout=2100&type=transverse');
  });

  test('même cas, métier : plafond 24 €/h, 840 € pris en charge', () => {
    const r = montantExpress({ ...HCR, type: 'metier' }, DECEMBRE);
    assert.ok(r.type === 'montant');
    assert.deepEqual(r.pedagogie, { finance: 840, reste: 1260, confiance: 'exact' });
    assert.equal(r.plafondHoraire, 24);
    assert.match(r.hypotheses, /métier/);
  });

  test('coût sous le plafond : reste à charge à 0, jamais négatif ni -0', () => {
    const r = montantExpress({ ...HCR, cout: 500, type: 'transverse' }, DECEMBRE);
    assert.ok(r.type === 'montant');
    assert.equal(r.pedagogie.finance, 500);
    assert.ok(Object.is(r.pedagogie.reste, 0));
  });

  test('entreprise choisie : taille INSEE dans les hypothèses, SIRET transmis au simulateur', () => {
    const r = montantExpress({ ...HCR, idcc: null, entreprise: entrepriseHcr('less_11'), siret: '10495579400011', type: 'transverse' }, DECEMBRE);
    assert.ok(r.type === 'montant');
    assert.match(r.hypotheses, /moins de\s11\ssalariés\s\(tranche INSEE\)/);
    assert.equal(r.adresseSimulateur, '/simulateur/?siren=10495579400011&heures=35&cout=2100&type=transverse');
  });

  test('janvier 2027 : barème 2026 en attente du suivant', () => {
    const r = montantExpress({ ...HCR, type: 'transverse' }, new Date('2027-01-15T12:00:00Z'));
    assert.ok(r.type === 'montant' && r.enAttente && r.annee === 2026);
  });
});

describe('montantExpress : montant avec un avertissement du moteur', () => {
  test('AKTO, organismes de formation (IDCC 1516) : montant affiché, enveloppe épuisée signalée', () => {
    const r = montantExpress({ ...HCR, idcc: '1516', type: 'transverse' }, DECEMBRE);
    assert.ok(r.type === 'montant');
    assert.equal(r.pedagogie.finance, 2100);
    assert.equal(r.avertissements.length, 1);
    assert.match(r.avertissements[0], /AKTO signale que l'enveloppe de la branche «\sOrganismes de formation\s» est épuisée/);
  });

  test('50 salariés et plus avec une enveloppe de branche (Afdas, IDCC 3090) : la règle du moteur est dite', () => {
    const entreprise = { ...entrepriseHcr('50_299'), idccs: ['3090'], idccSiege: ['3090'] };
    const r = montantExpress({ ...HCR, idcc: null, entreprise, type: 'transverse' }, DECEMBRE);
    assert.ok(r.type === 'montant');
    assert.equal(r.pedagogie.finance, 1200);
    assert.ok(r.avertissements.some((a) => /^Entreprise de\s50\ssalariés et plus/.test(a)), r.avertissements.join(' | '));
  });

  test('cas ordinaire (AKTO HCR, moins de 11 salariés) : aucun avertissement', () => {
    const r = montantExpress({ ...HCR, type: 'transverse' }, DECEMBRE);
    assert.ok(r.type === 'montant');
    assert.deepEqual(r.avertissements, []);
  });
});

describe('montantExpress : sans montant', () => {
  test('colonnes OPCO différentes : aucun montant', () => {
    const r = montantExpress(
      { ...HCR, siro: { statut: 'trouve', idcc: '1486', proprietaire: 'atlas', gestion: 'akto' }, type: 'transverse' },
      DECEMBRE,
    );
    assert.ok(r.type === 'sans-montant' && r.raison === 'divergent');
    assert.match(r.message, /ATLAS/);
    assert.match(r.message, /AKTO/);
  });

  test('Atlas BETIC (IDCC 1486) : pas de plafond publié, pas de montant', () => {
    const r = montantExpress({ ...HCR, idcc: '1486', type: 'transverse' }, DECEMBRE);
    assert.ok(r.type === 'sans-montant' && r.raison === 'sans-bareme');
    assert.equal(r.opco?.slug, 'atlas');
    assert.equal(r.ficheOpco, '/opco/atlas/');
  });

  test('50 salariés et plus : pas de montant, règle des 50 salariés', () => {
    const r = montantExpress({ ...HCR, idcc: null, entreprise: entrepriseHcr('50_299'), type: 'transverse' }, DECEMBRE);
    assert.ok(r.type === 'sans-montant' && r.raison === 'pdc-ferme');
    assert.match(r.message, /moins de\s50\ssalariés/);
  });

  test('enveloppe épuisée (AKTO, IDCC 0573) : pas de montant, alerte citée', () => {
    const r = montantExpress({ ...HCR, idcc: '0573', type: 'transverse' }, DECEMBRE);
    assert.ok(r.type === 'sans-montant' && r.raison === 'aucune-prise-en-charge');
    assert.match(r.message, /épuisée/);
  });

  test('IDCC 9999 : OPCO inconnu', () => {
    const r = montantExpress({ ...HCR, idcc: '9999', type: 'transverse' }, DECEMBRE);
    assert.ok(r.type === 'sans-montant' && r.raison === 'inconnu' && r.opco === null);
  });
});

describe('identifierOpco', () => {
  test('la Table SIRET-OPCO l’emporte sur la convention et confirme', () => {
    const id = identifierOpco({ entreprise: null, idcc: '1979', siro: { statut: 'trouve', idcc: '2596', proprietaire: 'opco-ep', gestion: null } });
    assert.ok(id.statut === 'retenu');
    assert.deepEqual([id.opcoSlug, id.idcc, id.certitude, id.origine, id.repli], ['opco-ep', '2596', 'confirme', 'table-siret-opco', null]);
  });

  test('OPCO de gestion égal au propriétaire : pas de divergence', () => {
    const id = identifierOpco({ entreprise: null, idcc: null, siro: { statut: 'trouve', idcc: '1979', proprietaire: 'akto', gestion: 'akto' } });
    assert.ok(id.statut === 'retenu' && id.opcoSlug === 'akto');
  });

  test('table injoignable, absente ou en anomalie : repli sur la convention, signalé', () => {
    const cas = [
      [{ statut: 'erreur' }, 'injoignable'],
      [{ statut: 'absent' }, 'sans-reponse'],
      [{ statut: 'trouve', idcc: null, proprietaire: null, gestion: null }, 'sans-reponse'],
    ] as const;
    for (const [siro, repli] of cas) {
      const id = identifierOpco({ entreprise: null, idcc: '1979', siro });
      assert.ok(id.statut === 'retenu', repli);
      assert.deepEqual([id.opcoSlug, id.certitude, id.origine, id.repli], ['akto', 'fiable', 'convention', repli]);
    }
  });

  test('table non interrogée (mode IDCC) : pas de repli signalé', () => {
    const id = identifierOpco({ entreprise: null, idcc: '1979', siro: null });
    assert.ok(id.statut === 'retenu' && id.repli === null);
  });

  test('ni entreprise ni IDCC : inconnu', () => {
    assert.equal(identifierOpco({ entreprise: null, idcc: null, siro: null }).statut, 'inconnu');
  });
});

describe('typeDistingue et libelleDeConvention', () => {
  test('HCR (25 et 24 €/h) et Coiffure (25 et 15 €/h) distinguent ; Afdas (40 et 40 €/h) non', () => {
    const id = (idcc: string) => identifierOpco({ entreprise: null, idcc, siro: null });
    assert.equal(typeDistingue(id('1979'), null), true);
    assert.equal(typeDistingue(id('2596'), null), true);
    const afdas = identifierOpco({ entreprise: null, idcc: null, siro: { statut: 'trouve', idcc: null, proprietaire: 'afdas', gestion: null } });
    assert.equal(typeDistingue(afdas, null), false);
  });

  test('un plafond propre à la taille rend le type sans effet (AKTO HCR, 50 à 299 salariés : 35 €/h)', () => {
    assert.equal(typeDistingue(identifierOpco({ entreprise: null, idcc: '1979', siro: null }), '50_299'), false);
  });

  test('OPCO non retenu : pas de choix', () => {
    assert.equal(typeDistingue({ statut: 'inconnu', motif: 'x', repli: null }, null), false);
  });

  test('libellé d’une convention', () => {
    assert.equal(libelleDeConvention('1979'), `${libelleDeConvention('1979')?.split(' · ')[0]} · AKTO`);
    assert.equal(libelleDeConvention('573')?.endsWith(' · AKTO'), true);
    assert.equal(libelleDeConvention('0000'), null);
    assert.equal(libelleDeConvention('abc'), null);
  });
});

test('aucun montant écrit en dur : le module n’a pas de littéral en euros', () => {
  assert.doesNotMatch(readFileSync(new URL('../src/lib/montant-express.ts', import.meta.url), 'utf8'), /\d\s?€/);
});
