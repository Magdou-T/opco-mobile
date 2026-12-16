// Mesure d'audience (lib/mesure-audience.ts) : sans cookie, adresse nettoyée, un seul module qui parle au traceur.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ADRESSE_MATOMO,
  ID_SITE_MATOMO,
  MESURE_ACTIVE,
  SCRIPT_MATOMO,
  SCRIPT_OPPOSITION,
  adresseSuivie,
  suivreEvenement,
  suivrePage,
} from '../src/lib/mesure-audience';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const MODULE = readFileSync(join(SRC, 'lib/mesure-audience.ts'), 'utf8');

function fichiers(dossier: string): string[] {
  return readdirSync(dossier, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? fichiers(join(dossier, e.name)) : /\.tsx?$/.test(e.name) ? [join(dossier, e.name)] : [],
  );
}

describe('mesure d’audience', () => {
  test('l’adresse envoyée perd ses paramètres et son ancre (nom d’entreprise, SIREN, coût)', () => {
    assert.equal(
      adresseSuivie('https://www.financementopco.fr/simulateur/?entreprise=Atelier&siren=123456789&cout=2800#resultats'),
      'https://www.financementopco.fr/simulateur/',
    );
    assert.equal(adresseSuivie('https://www.financementopco.fr/'), 'https://www.financementopco.fr/');
  });

  test('le traceur est réglé sans cookie et charge matomo.js depuis l’installation de SFG Développement', () => {
    assert.match(MODULE, /\['disableCookies'\]/);
    assert.equal(ADRESSE_MATOMO, 'https://stats.formationobligatoire.fr/');
    assert.ok(ADRESSE_MATOMO.endsWith('/'));
    assert.ok(SCRIPT_OPPOSITION.startsWith(`${ADRESSE_MATOMO}index.php?module=CoreAdminHome&action=optOutJS`));
  });

  test('sans numéro de site, aucun code publié et aucune commande', () => {
    assert.equal(MESURE_ACTIVE, ID_SITE_MATOMO !== null);
    if (!MESURE_ACTIVE) assert.equal(SCRIPT_MATOMO, '');
    else {
      assert.match(SCRIPT_MATOMO, /disableCookies/);
      assert.doesNotMatch(SCRIPT_MATOMO, /trackPageView/);
    }
    // Hors navigateur (rendu statique), les fonctions ne font rien et ne lèvent rien.
    assert.doesNotThrow(() => suivrePage('https://www.financementopco.fr/', 'Accueil', null));
    assert.doesNotThrow(() => suivreEvenement('Calcul', 'Simulateur'));
  });

  test('seul lib/mesure-audience.ts parle au traceur (_paq, trackEvent, trackPageView)', () => {
    const parlent = fichiers(SRC)
      .filter((f) => /_paq|trackEvent|trackPageView/.test(readFileSync(f, 'utf8')))
      .map((f) => relative(SRC, f).split('\\').join('/'));
    assert.deepEqual(parlent, ['lib/mesure-audience.ts']);
  });
});
