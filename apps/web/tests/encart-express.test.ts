// Encart du montant express (accueil) : fonctions pures de la saisie, sans valeur de @opco/core.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseResultatRechercheEntreprises } from '@opco/core';
import { idccSaisi, siretAInterroger } from '../src/lib/encart-express';

const reponses = (
  JSON.parse(readFileSync(new URL('./fixtures/recherche-entreprises.json', import.meta.url), 'utf8')) as { results: Record<string, unknown>[] }
).results.map(parseResultatRechercheEntreprises);
const avecEtablissements = reponses.find((e) => e.siren === '383474814')!;

describe('siretAInterroger', () => {
  test('SIRET d’un établissement saisi, avec des espaces : ce SIRET', () => {
    const autre = avecEtablissements.etablissements.find((e) => e.siret !== avecEtablissements.siege.siret)!;
    assert.ok(autre, 'un établissement autre que le siège');
    const saisie = autre.siret.replace(/^(\d{3})(\d{3})(\d{3})(\d{5})$/, '$1 $2 $3 $4');
    assert.equal(siretAInterroger(saisie, avecEtablissements), autre.siret);
  });

  test('nom ou SIREN saisi : SIRET du siège', () => {
    assert.equal(siretAInterroger('carrefour', avecEtablissements), avecEtablissements.siege.siret);
    assert.equal(siretAInterroger(avecEtablissements.siren, avecEtablissements), avecEtablissements.siege.siret);
  });

  test('SIRET d’une autre entreprise : SIRET du siège de l’entreprise choisie', () => {
    assert.equal(siretAInterroger('10495579400011', avecEtablissements), avecEtablissements.siege.siret);
  });

  test('siège sans SIRET : null', () => {
    const sansSiret = { ...avecEtablissements, siege: { ...avecEtablissements.siege, siret: '' } };
    assert.equal(siretAInterroger('carrefour', sansSiret), null);
  });
});

describe('idccSaisi', () => {
  test('un à quatre chiffres, complétés à quatre', () => {
    assert.equal(idccSaisi('1979'), '1979');
    assert.equal(idccSaisi(' 573 '), '0573');
  });
  test('autre saisie : null', () => {
    for (const s of ['', '12345', 'abc', '19 79']) assert.equal(idccSaisi(s), null, s);
  });
});

test('le module n’importe aucune valeur de @opco/core', () => {
  const texte = readFileSync(new URL('../src/lib/encart-express.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(texte, /^import\s+(?!type\b)[^;]*from\s+'@opco\/core'/m);
});
