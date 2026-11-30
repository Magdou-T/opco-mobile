// Offre du site : conseils par e-mail, pas de montage de dossier.
// Lecture du code source : ces promesses se voient dans les textes, pas dans le calcul.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LIBELLES_DES_SUJETS, SUJETS } from '../src/lib/contact';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));

/** Chemins (relatifs à src/) des fichiers .ts et .tsx dont le texte correspond au motif. */
function fichiersQuiContiennent(motif: RegExp): string[] {
  const trouves: string[] = [];
  const parcourir = (dossier: string) => {
    for (const e of readdirSync(dossier, { withFileTypes: true })) {
      const chemin = join(dossier, e.name);
      if (e.isDirectory()) parcourir(chemin);
      else if (/\.tsx?$/.test(e.name)) {
        const relatif = relative(SRC, chemin).split('\\').join('/');
        // La page À propos décrit SFG Développement, pas le site.
        if (relatif !== 'app/a-propos/page.tsx' && motif.test(readFileSync(chemin, 'utf8'))) trouves.push(relatif);
      }
    }
  };
  parcourir(SRC);
  return trouves.sort();
}

test('aucun texte du site ne promet de monter ou déposer un dossier', () => {
  const motif = /monter (?:votre|un|le|vos) dossier|dossier[^.]{0,40}à monter|constitue la demande|Accompagnement assuré par/i;
  assert.deepEqual(fichiersQuiContiennent(motif), []);
});

test('le premier sujet du formulaire parle de vérifier un financement', () => {
  assert.equal(SUJETS[0], 'Vérifier un montant ou un financement OPCO');
  assert.equal(LIBELLES_DES_SUJETS[SUJETS[0]], 'Financement OPCO');
});
