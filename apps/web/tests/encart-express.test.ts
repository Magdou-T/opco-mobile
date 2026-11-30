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

describe('encart : lecture du composant (comportements qui ne se voient qu’au navigateur)', () => {
  const encart = readFileSync(new URL('../src/components/accueil/MontantExpress.tsx', import.meta.url), 'utf8');

  test('pendant le calcul, les champs sont verrouillés (pas de changement d’entreprise en cours de route)', () => {
    assert.match(encart, /<fieldset disabled=\{enCours\}/);
  });

  test('un résultat devenu périmé (entreprise ou mode changés pendant le calcul) est écarté', () => {
    assert.match(encart, /if \(generation\.current !== maGeneration\) return;/);
  });

  test('cibles tactiles : chaque lien ou bouton-lien de l’encart fait au moins 44 px sous 1 024 px', () => {
    // Tous passent par la constante LIEN ; aucun « lien » écrit en dur sans hauteur minimale.
    assert.match(encart, /const LIEN = 'lien inline-flex min-h-11 items-center lg:min-h-9';/);
    assert.ok((encart.match(/\$\{LIEN\}|\{LIEN\}/g) ?? []).length >= 8);
    const enDur = [...encart.matchAll(/className=["'`]([^"'`]*\blien\b[^"'`]*)["'`]/g)].map((m) => m[1]);
    assert.deepEqual(enDur.filter((c) => !/\bmin-h-11\b/.test(c)), []);
  });

  test('après le choix d’une entreprise, le focus va à sa carte, jamais dans le vide', () => {
    assert.match(encart, /focusApres\.current = 'entreprise'/);
    assert.match(encart, /ref=\{carteEntreprise\}/);
  });

  test('les avertissements du moteur s’affichent sous le montant surligné', () => {
    assert.match(encart, /issue\.avertissements\.length > 0 && \(\s*<Callout tone="avertissement"/);
  });
});
