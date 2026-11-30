// Dates de vérification par valeur et année des barèmes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EMBEDDED_OPCOS } from '@opco/core';
import { ANNEE_DES_BAREMES, anneeDuBareme, dateDeLaNote, dateDeLaValeur, enAttenteDuBaremeSuivant } from '../src/lib/baremes';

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
