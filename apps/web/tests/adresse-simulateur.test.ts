// Adresse du simulateur : ouverture sur un OPCO et une branche, ou sur ce que le montant express de l'accueil a saisi.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EMBEDDED_OPCOS } from '@opco/core';
import { adresseDuSimulateur, etatDepuisAdresse } from '../src/lib/adresse-simulateur';

describe('etatDepuisAdresse', () => {
  test('OPCO et branche valides', () => {
    assert.deepEqual(etatDepuisAdresse('?opco=opco-ep&branche=coiffure', EMBEDDED_OPCOS), {
      opcoKnown: true,
      selectedOpcoSlug: 'opco-ep',
      selectedBrancheId: 'coiffure',
    });
  });
  test('branche d\u2019un autre OPCO : OPCO seul', () => {
    assert.deepEqual(etatDepuisAdresse('?opco=akto&branche=coiffure', EMBEDDED_OPCOS), {
      opcoKnown: true,
      selectedOpcoSlug: 'akto',
    });
  });
  test('OPCO inconnu, vide ou absent : rien', () => {
    for (const r of ['?opco=inconnu', '?opco=', '', '?branche=coiffure']) {
      assert.deepEqual(etatDepuisAdresse(r, EMBEDDED_OPCOS), {});
    }
  });
  test('aller-retour', () => {
    const adresse = adresseDuSimulateur({ opco: 'opco-ep', branche: 'coiffure' });
    assert.ok(adresse.startsWith('/simulateur/?'));
    assert.equal(etatDepuisAdresse(new URL(adresse, 'https://x').search, EMBEDDED_OPCOS).selectedBrancheId, 'coiffure');
  });
  test('adresse sans branche', () => {
    assert.equal(adresseDuSimulateur({ opco: 'akto' }), '/simulateur/?opco=akto');
  });
});

describe('ce que le montant express transmet', () => {
  test('aller-retour : entreprise, durée, coût et type', () => {
    const adresse = adresseDuSimulateur({ siren: '000000000', heures: 35, cout: 2100, type: 'metier' });
    assert.equal(adresse, '/simulateur/?siren=000000000&heures=35&cout=2100&type=metier');
    assert.deepEqual(etatDepuisAdresse(new URL(adresse, 'https://x').search, EMBEDDED_OPCOS), {
      companyName: '000000000',
      durationHours: 35,
      pedagogyCostTotal: 2100,
      pedagogyCostPerHour: 60,
      formationType: 'certification',
    });
  });

  test('SIRET avec espaces : chiffres collés ; type transverse', () => {
    assert.deepEqual(etatDepuisAdresse('?siren=104%20955%20794%2000011&type=transverse', EMBEDDED_OPCOS), {
      companyName: '10495579400011',
      formationType: 'non_certifiante',
    });
  });

  test('IDCC 1979 : AKTO, branche HCR', () => {
    assert.deepEqual(etatDepuisAdresse('?idcc=1979', EMBEDDED_OPCOS), {
      opcoKnown: true,
      selectedOpcoSlug: 'akto',
      detectedIdcc: '1979',
      idccEtablissements: ['1979'],
      selectedBrancheId: 'hcr',
    });
    assert.equal(adresseDuSimulateur({ idcc: '1979', heures: 14, cout: 700, type: 'transverse' }), '/simulateur/?idcc=1979&heures=14&cout=700&type=transverse');
  });

  test('IDCC 1486 : Atlas', () => {
    const etat = etatDepuisAdresse('?idcc=1486', EMBEDDED_OPCOS);
    assert.equal(etat.selectedOpcoSlug, 'atlas');
    assert.equal(etat.detectedIdcc, '1486');
  });

  test('IDCC inconnu, échappatoire ou illisible : ignoré', () => {
    for (const r of ['?idcc=9999', '?idcc=abc', '?idcc=']) assert.deepEqual(etatDepuisAdresse(r, EMBEDDED_OPCOS), {});
  });

  test('un OPCO valide l’emporte sur l’IDCC', () => {
    assert.deepEqual(etatDepuisAdresse('?opco=opco-ep&idcc=1979', EMBEDDED_OPCOS), { opcoKnown: true, selectedOpcoSlug: 'opco-ep' });
  });

  test('valeurs hors bornes ignorées une à une', () => {
    assert.deepEqual(etatDepuisAdresse('?heures=0&cout=-5&type=intra&siren=12', EMBEDDED_OPCOS), {});
    assert.deepEqual(etatDepuisAdresse('?heures=10001&cout=10000001', EMBEDDED_OPCOS), {});
    assert.deepEqual(etatDepuisAdresse('?heures=35', EMBEDDED_OPCOS), { durationHours: 35, pedagogyCostTotal: null, pedagogyCostPerHour: null });
    assert.deepEqual(etatDepuisAdresse('?cout=abc&heures=14', EMBEDDED_OPCOS), { durationHours: 14, pedagogyCostTotal: null, pedagogyCostPerHour: null });
  });

  test('texte libre du formulaire sans JavaScript', () => {
    assert.deepEqual(etatDepuisAdresse('?entreprise=%20Brasserie%20du%20Quai%20', EMBEDDED_OPCOS), { companyName: 'Brasserie du Quai' });
    assert.deepEqual(etatDepuisAdresse('?entreprise=a', EMBEDDED_OPCOS), {});
    assert.deepEqual(etatDepuisAdresse(`?entreprise=${'x'.repeat(121)}`, EMBEDDED_OPCOS), {});
    // Un SIREN valide l'emporte sur le texte libre.
    assert.equal(etatDepuisAdresse('?siren=000000000&entreprise=Brasserie', EMBEDDED_OPCOS).companyName, '000000000');
  });

  test('formulaire sans JavaScript : espaces, virgule décimale et symbole euro acceptés', () => {
    assert.deepEqual(etatDepuisAdresse('?heures=35&cout=1%20750%2C50%20%E2%82%AC', EMBEDDED_OPCOS), {
      durationHours: 35,
      pedagogyCostTotal: 1750.5,
      pedagogyCostPerHour: 50.01428571428571,
    });
  });

  test('sans paramètre : la page du simulateur', () => {
    assert.equal(adresseDuSimulateur({}), '/simulateur/');
  });
});

describe('ouverture par un lien interne (navigation Next.js)', () => {
  // Un lien interne (`Button` ou `Link` vers /simulateur/?…) crée l'état du simulateur avant que la barre d'adresse ne
  // change : l'initialiseur de `useState` lit encore l'adresse de la page quittée. Constaté le 30/11/2026 depuis les
  // pages de branche (lot A) et le montant express (lot B). Lecture du code source : le défaut ne se voit qu'au navigateur.
  const source = readFileSync(new URL('../src/hooks/useWizard.ts', import.meta.url), 'utf8');

  test("useWizard relit l'adresse une fois monté et l'applique à l'état", () => {
    assert.match(source, /useEffect\(\(\) => \{[^}]*etatDepuisAdresse\(window\.location\.search, EMBEDDED_OPCOS\)/);
  });
});
