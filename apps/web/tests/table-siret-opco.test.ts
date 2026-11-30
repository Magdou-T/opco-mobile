// Table SIRET-OPCO de France compétences, lue par l'API tabulaire de data.gouv.fr (montant express de l'accueil) :
// correspondance des libellés de la table avec les fiches du site, lecture d'une réponse, appel réseau et ses échecs.
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EMBEDDED_OPCOS } from '@opco/core';
import {
  RESSOURCE_TABLE_SIRET_OPCO,
  adresseTableSiretOpco,
  interrogerTableSiretOpco,
  lireReponseSiro,
  slugDepuisNomSiro,
} from '../src/lib/table-siret-opco';

describe('slugDepuisNomSiro', () => {
  test('les onze libellés de la table mènent aux slugs des fiches', () => {
    const attendus: Record<string, string> = {
      AFDAS: 'afdas',
      AKTO: 'akto',
      ATLAS: 'atlas',
      CONSTRUCTYS: 'constructys',
      "L'OPCOMMERCE": 'opcommerce',
      OCAPIAT: 'ocapiat',
      OPCO2I: 'opco2i',
      'OPCO EP': 'opco-ep',
      'OPCO MOBILITES': 'opco-mobilites',
      'OPCO SANTE': 'opco-sante',
      'UNIFORMATION COHESION SOCIALE': 'uniformation',
    };
    for (const [nom, slug] of Object.entries(attendus)) assert.equal(slugDepuisNomSiro(nom), slug, nom);
    for (const slug of Object.values(attendus)) assert.ok(EMBEDDED_OPCOS.some((o) => o.slug === slug), slug);
    assert.equal(new Set(Object.values(attendus)).size, EMBEDDED_OPCOS.length);
  });

  test('accents, casse, apostrophe et espaces ne comptent pas', () => {
    assert.equal(slugDepuisNomSiro('OPCOMMERCE'), 'opcommerce');
    assert.equal(slugDepuisNomSiro('Opco Santé'), 'opco-sante');
    assert.equal(slugDepuisNomSiro(' opco 2i '), 'opco2i');
  });

  test('libellé inconnu, vide ou absent : null', () => {
    for (const nom of ['OPCO INCONNU', '', null]) assert.equal(slugDepuisNomSiro(nom), null);
  });
});

describe('lireReponseSiro', () => {
  test('une ligne avec OPCO de gestion', () => {
    assert.deepEqual(
      lireReponseSiro({ data: [{ SIRET: '91930271100016', IDCC: '1486', OPCO_PROPRIETAIRE: 'ATLAS', OPCO_GESTION: 'AKTO' }] }),
      { statut: 'trouve', idcc: '1486', proprietaire: 'atlas', gestion: 'akto' },
    );
  });

  test('une ligne sans OPCO de gestion', () => {
    assert.deepEqual(
      lireReponseSiro({ data: [{ SIRET: '10495579400011', IDCC: '2596', OPCO_PROPRIETAIRE: 'OPCO EP', OPCO_GESTION: null }] }),
      { statut: 'trouve', idcc: '2596', proprietaire: 'opco-ep', gestion: null },
    );
  });

  test('ligne en anomalie déclarative : trouvée, sans OPCO', () => {
    assert.deepEqual(lireReponseSiro({ data: [{ SIRET: '00000000000000', IDCC: null, OPCO_PROPRIETAIRE: null, OPCO_GESTION: null }] }), {
      statut: 'trouve',
      idcc: null,
      proprietaire: null,
      gestion: null,
    });
  });

  test('aucune ligne : absent', () => {
    assert.deepEqual(lireReponseSiro({ data: [] }), { statut: 'absent' });
  });

  test('réponse illisible : erreur', () => {
    for (const brut of [null, 'x', {}, { data: 'x' }, { data: [null] }]) assert.deepEqual(lireReponseSiro(brut), { statut: 'erreur' });
  });
});

describe('interrogerTableSiretOpco', () => {
  const fetchOrigine = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = fetchOrigine;
  });

  test('adresse : ressource de la table et filtre exact', () => {
    assert.equal(RESSOURCE_TABLE_SIRET_OPCO, 'b2452a3d-7786-4a26-99c3-0389fbb3763e');
    assert.equal(
      adresseTableSiretOpco('10495579400011'),
      'https://tabular-api.data.gouv.fr/api/resources/b2452a3d-7786-4a26-99c3-0389fbb3763e/data/?SIRET__exact=10495579400011',
    );
  });

  test('un SIRET qui n’a pas 14 chiffres : absent, sans appel réseau', async () => {
    let appels = 0;
    globalThis.fetch = (async () => {
      appels++;
      throw new Error('aucun appel attendu');
    }) as typeof fetch;
    for (const siret of ['123', '1049557940001A', '104955794000111']) {
      assert.deepEqual(await interrogerTableSiretOpco(siret), { statut: 'absent' });
    }
    assert.equal(appels, 0);
  });

  test('réponse lue : l’adresse appelée est celle de la table, sans identifiant', async () => {
    let appel: { url: string; init?: RequestInit } | null = null;
    globalThis.fetch = (async (url: string, init?: RequestInit) => {
      appel = { url, init };
      return new Response(JSON.stringify({ data: [{ SIRET: '10495579400011', IDCC: '2596', OPCO_PROPRIETAIRE: 'OPCO EP', OPCO_GESTION: null }] }));
    }) as typeof fetch;
    assert.deepEqual(await interrogerTableSiretOpco('10495579400011'), {
      statut: 'trouve',
      idcc: '2596',
      proprietaire: 'opco-ep',
      gestion: null,
    });
    // Affecté dans la fonction remplaçante : TypeScript ne le voit pas, d'où la lecture typée.
    const vu = appel as { url: string; init?: RequestInit } | null;
    assert.ok(vu);
    assert.equal(vu.url, adresseTableSiretOpco('10495579400011'));
    assert.equal(vu.init?.credentials, 'omit');
  });

  test('réseau en échec ou statut HTTP d’erreur : erreur', async () => {
    globalThis.fetch = (async () => {
      throw new TypeError('Failed to fetch');
    }) as typeof fetch;
    assert.deepEqual(await interrogerTableSiretOpco('10495579400011'), { statut: 'erreur' });
    globalThis.fetch = (async () => new Response('indisponible', { status: 503 })) as typeof fetch;
    assert.deepEqual(await interrogerTableSiretOpco('10495579400011'), { statut: 'erreur' });
  });

  test('une table qui ne répond pas : erreur au bout du délai, pas d’attente sans fin', async () => {
    // fetch qui ne répond jamais, sauf s'il est annulé (comme le vrai fetch).
    globalThis.fetch = ((_url: string, init?: RequestInit) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(init.signal?.reason ?? new DOMException('annulée', 'AbortError')));
      })) as typeof fetch;
    const debut = Date.now();
    assert.deepEqual(await interrogerTableSiretOpco('10495579400011', undefined, 30), { statut: 'erreur' });
    assert.ok(Date.now() - debut < 2000);
  });

  test('une requête annulée par l’appelant est relancée, pas lue comme une erreur', async () => {
    globalThis.fetch = ((_url: string, init?: RequestInit) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('annulée', 'AbortError')));
      })) as typeof fetch;
    const appelant = new AbortController();
    const promesse = interrogerTableSiretOpco('10495579400011', appelant.signal);
    appelant.abort();
    await assert.rejects(promesse, { name: 'AbortError' });
  });

  test('le module ne pose ni cookie ni stockage et n’appelle pas France compétences', () => {
    const texte = readFileSync(new URL('../src/lib/table-siret-opco.ts', import.meta.url), 'utf8');
    assert.doesNotMatch(texte, /localStorage|sessionStorage|document\.cookie|francecompetences/);
  });
});
