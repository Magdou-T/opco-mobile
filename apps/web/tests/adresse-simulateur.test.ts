// Adresse du simulateur : ouverture sur un OPCO et une branche.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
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
