// Mouvement du site (lib/mouvement.ts, components/site/Mouvement.tsx, globals.css) : rien n'est masqué tant que le
// script de l'en-tête n'a pas posé `data-mouvement` sur la racine, et il ne le pose ni en mouvement réduit ni dans un
// navigateur qui ne sait pas observer l'entrée d'un élément à l'écran. Un délai de secours retire l'attribut si
// l'observateur n'a pas pris le relais. Les montants qui se comptent reprennent leur texte au caractère près.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  ATTRIBUT_MOUVEMENT,
  DELAI_DE_SECOURS_MS,
  MOUVEMENT_PRET,
  SCRIPT_MOUVEMENT,
  courbeDeSortie,
  ecrireCompte,
  lireCompte,
  lireDuree,
} from '../src/lib/mouvement';

const source = (chemin: string) => readFileSync(fileURLToPath(new URL(chemin, import.meta.url)), 'utf8');

const INSECABLE = String.fromCharCode(0xa0);
const FINE = String.fromCharCode(0x202f);

interface FausseRacine {
  attributs: Map<string, string>;
  setAttribute(nom: string, valeur: string): void;
  getAttribute(nom: string): string | null;
  removeAttribute(nom: string): void;
}

/** Exécute le script de l'en-tête dans une fenêtre simulée ; renvoie la racine et les minuteries posées. */
function executer({ observateur = true, reduit = false }: { observateur?: boolean; reduit?: boolean } = {}) {
  const racine: FausseRacine = {
    attributs: new Map(),
    setAttribute(nom, valeur) {
      this.attributs.set(nom, valeur);
    },
    getAttribute(nom) {
      return this.attributs.get(nom) ?? null;
    },
    removeAttribute(nom) {
      this.attributs.delete(nom);
    },
  };
  const minuteries: { fonction: () => void; delai: number }[] = [];
  const window: Record<string, unknown> = {
    matchMedia: (requete: string) => ({ matches: reduit && requete.includes('prefers-reduced-motion') }),
    setTimeout: (fonction: () => void, delai: number) => minuteries.push({ fonction, delai }),
  };
  if (observateur) window.IntersectionObserver = function IntersectionObserver() {};
  new Function('window', 'document', SCRIPT_MOUVEMENT)(window, { documentElement: racine });
  return { racine, minuteries };
}

describe('mouvement : script de l’en-tête', () => {
  test('mouvement permis : l’attribut est posé sur la racine, vide', () => {
    const { racine } = executer();
    assert.equal(ATTRIBUT_MOUVEMENT, 'data-mouvement');
    assert.equal(racine.attributs.get(ATTRIBUT_MOUVEMENT), '');
  });

  test('mouvement réduit demandé au système : aucun attribut, rien ne sera masqué ni animé', () => {
    const { racine, minuteries } = executer({ reduit: true });
    assert.equal(racine.attributs.size, 0);
    assert.equal(minuteries.length, 0);
  });

  test('navigateur sans IntersectionObserver : aucun attribut', () => {
    const { racine } = executer({ observateur: false });
    assert.equal(racine.attributs.size, 0);
  });

  test('délai de secours : sans observateur au bout du délai, l’attribut est retiré', () => {
    const { racine, minuteries } = executer();
    assert.equal(minuteries.length, 1);
    assert.equal(minuteries[0].delai, DELAI_DE_SECOURS_MS);
    minuteries[0].fonction();
    assert.equal(racine.attributs.has(ATTRIBUT_MOUVEMENT), false);
  });

  test('délai de secours : l’observateur en place, l’attribut reste', () => {
    const { racine, minuteries } = executer();
    racine.setAttribute(ATTRIBUT_MOUVEMENT, MOUVEMENT_PRET);
    minuteries[0].fonction();
    assert.equal(racine.attributs.get(ATTRIBUT_MOUVEMENT), MOUVEMENT_PRET);
  });

  test('une fenêtre qui refuse matchMedia ne casse rien : aucun attribut, aucune erreur', () => {
    const racine = { setAttribute: () => assert.fail('attribut posé') };
    const window = {
      IntersectionObserver() {},
      matchMedia() {
        throw new Error('refusé');
      },
    };
    assert.doesNotThrow(() => new Function('window', 'document', SCRIPT_MOUVEMENT)(window, { documentElement: racine }));
  });

  test('le script ne lit ni ne pose rien d’autre : pas de stockage, pas de cookie, pas de requête', () => {
    assert.doesNotMatch(SCRIPT_MOUVEMENT, /localStorage|sessionStorage|cookie|fetch|XMLHttpRequest|postMessage/);
  });
});

describe('mouvement : montants qui se comptent', () => {
  test('un montant à milliers et décimales est lu avec son séparateur et son unité', () => {
    const texte = `1${INSECABLE}750,00${INSECABLE}€`;
    const compte = lireCompte(texte);
    assert.deepEqual(compte, { prefixe: '', valeur: 1750, decimales: 2, separateur: INSECABLE, suffixe: `${INSECABLE}€` });
  });

  test('à l’arrivée, le texte écrit est le texte d’origine, au caractère près', () => {
    for (const texte of [
      `1${INSECABLE}750,00${INSECABLE}€`,
      `875,00${INSECABLE}€`,
      `25,00${INSECABLE}€/h`,
      `35${INSECABLE}h`,
      `12${FINE}345${FINE}678,5 unités`,
      'Environ 50 %',
    ]) {
      const compte = lireCompte(texte);
      assert.ok(compte, texte);
      assert.equal(ecrireCompte(compte, 1), texte);
    }
  });

  test('au départ, le compte vaut zéro dans la même forme ; à mi-course, la moitié', () => {
    const compte = lireCompte(`1${INSECABLE}750,00${INSECABLE}€`);
    assert.ok(compte);
    assert.equal(ecrireCompte(compte, 0), `0,00${INSECABLE}€`);
    assert.equal(ecrireCompte(compte, 0.5), `875,00${INSECABLE}€`);
    assert.equal(ecrireCompte(compte, 0.8), `1${INSECABLE}400,00${INSECABLE}€`);
  });

  test('une part hors de la course est ramenée à ses bornes', () => {
    const compte = lireCompte(`35${INSECABLE}h`);
    assert.ok(compte);
    assert.equal(ecrireCompte(compte, -1), `0${INSECABLE}h`);
    assert.equal(ecrireCompte(compte, 4), `35${INSECABLE}h`);
  });

  test('un texte sans nombre ne se compte pas', () => {
    assert.equal(lireCompte('retrouvée'), null);
    assert.equal(lireCompte(''), null);
  });

  test('la courbe part de 0, arrive à 1 et ne recule jamais', () => {
    assert.equal(courbeDeSortie(0), 0);
    assert.equal(courbeDeSortie(1), 1);
    let precedent = 0;
    for (let p = 0; p <= 1.0001; p += 0.05) {
      const v = courbeDeSortie(p);
      assert.ok(v >= precedent);
      precedent = v;
    }
  });

  test('les durées CSS se lisent en millisecondes', () => {
    assert.equal(lireDuree('600ms'), 600);
    assert.equal(lireDuree(' 1.2s '), 1200);
    assert.equal(lireDuree(''), 0);
    assert.equal(lireDuree('auto'), 0);
  });
});

describe('mouvement : câblage dans le site', () => {
  test('le gabarit pose le script dans l’en-tête du document et monte l’observateur', () => {
    const gabarit = source('../src/app/layout.tsx');
    assert.match(gabarit, /<script dangerouslySetInnerHTML=\{\{ __html: SCRIPT_MOUVEMENT \}\} \/>/);
    assert.match(gabarit, /<Mouvement \/>/);
    assert.match(gabarit, /<html lang="fr"[^>]*suppressHydrationWarning/);
  });

  test('la feuille de style ne masque un élément que sous l’attribut de la racine, et jamais à l’impression', () => {
    const css = source('../src/app/globals.css');
    const bloc = /@media not print \{\s*html\[data-mouvement\] \.revele:not\(\[data-vu\]\),[\s\S]*?opacity: 0;/.exec(css);
    assert.ok(bloc, 'les états masqués vivent dans @media not print, sous html[data-mouvement]');
    // Hors de ce bloc, aucune règle ne masque un élément à révéler.
    for (const m of css.matchAll(/^\s*([^{}@]*\.(?:revele|cascade|scene-ligne)[^{}]*)\{[^}]*opacity: 0;/gm)) {
      assert.match(m[1], /html\[data-mouvement\]/, m[1].trim());
    }
  });

  test('aucune animation du mouvement ne tourne en boucle', () => {
    const css = source('../src/app/globals.css');
    assert.doesNotMatch(css, /animation[^;]*\binfinite\b/);
  });

  test('l’observateur suit le contenu ajouté après coup et ne fait rien sans l’attribut', () => {
    const composant = source('../src/components/site/Mouvement.tsx');
    assert.match(composant, /if \(!racine\.hasAttribute\(ATTRIBUT_MOUVEMENT\)\) return;/);
    assert.match(composant, /new MutationObserver/);
    assert.match(composant, /racine\.setAttribute\(ATTRIBUT_MOUVEMENT, MOUVEMENT_PRET\)/);
  });
});
