// ============================================================
// Mouvement du site : révélations au défilement, scènes animées (plan de financement de l'accueil, vignettes des
// étapes) et montants qui se comptent. Tout part d'un attribut posé sur la racine du document avant l'affichage
// (layout.tsx) : sans lui, la feuille de style ne masque rien et le site s'affiche tel quel (pas de JavaScript,
// mouvement réduit demandé au système, navigateur ancien). Le composant `Mouvement` (components/site/Mouvement.tsx)
// observe ensuite les éléments et leur pose `data-vu` quand ils entrent à l'écran.
//
// Le script ne lit ni ne pose rien d'autre que l'attribut : aucun stockage, aucun cookie, aucune requête.
// Tests : tests/mouvement.test.ts. Guide : apps/web/DESIGN.md, section 7.
// ============================================================

/** Attribut de la racine du document : présent, le mouvement est permis ; `pret`, l'observateur est en place. */
export const ATTRIBUT_MOUVEMENT = 'data-mouvement';

/** Attribut posé sur un élément `.revele`, `.cascade`, `.trace` ou `.scene` quand il entre à l'écran. */
export const ATTRIBUT_VU = 'data-vu';

/** Valeur de l'attribut de la racine une fois l'observateur en place. */
export const MOUVEMENT_PRET = 'pret';

/** Sans observateur au bout de ce délai (script du site non chargé), l'attribut est retiré : tout s'affiche. */
export const DELAI_DE_SECOURS_MS = 4000;

/**
 * Script en ligne, exécuté avant l'affichage : le mouvement est permis si le navigateur sait observer l'entrée d'un
 * élément à l'écran et si le système ne demande pas un mouvement réduit. Un délai de secours retire l'attribut quand
 * l'observateur n'a pas pris le relais : un contenu ne reste jamais masqué.
 */
export const SCRIPT_MOUVEMENT =
  `try{if('IntersectionObserver'in window&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){` +
  `var r=document.documentElement;r.setAttribute('${ATTRIBUT_MOUVEMENT}','');` +
  `window.setTimeout(function(){if(r.getAttribute('${ATTRIBUT_MOUVEMENT}')==='')r.removeAttribute('${ATTRIBUT_MOUVEMENT}')},${DELAI_DE_SECOURS_MS})` +
  `}}catch(e){}`;

/* ============================================================
   Montants qui se comptent : le texte final reste celui de la page (« 1 750,00 € ») ; pendant le compte, seul le nombre
   change, écrit avec le même séparateur de milliers et le même nombre de décimales.
   ============================================================ */

export interface Compte {
  /** Texte avant le nombre. */
  prefixe: string;
  /** Valeur finale. */
  valeur: number;
  /** Nombre de décimales écrites. */
  decimales: number;
  /** Séparateur de milliers du texte d'origine (espace fine insécable par défaut). */
  separateur: string;
  /** Texte après le nombre (unité comprise). */
  suffixe: string;
}

/* Espace fine insécable, construite pour ne pas dépendre de l'écriture du fichier. */
const ESPACE_FINE = String.fromCharCode(0x202f);

/** Lit le premier nombre écrit à la française dans un texte (« 1 750,00 € », « 35 h », « 50 % ») ; null s'il n'y en a pas. */
export function lireCompte(texte: string): Compte | null {
  const m = /(\d{1,3}(?:\s\d{3})+|\d+)(?:,(\d+))?/.exec(texte);
  if (!m) return null;
  const entier = m[1].replace(/\s/g, '');
  const decimales = m[2] ?? '';
  const valeur = Number(`${entier}${decimales ? `.${decimales}` : ''}`);
  if (!Number.isFinite(valeur)) return null;
  return {
    prefixe: texte.slice(0, m.index),
    valeur,
    decimales: decimales.length,
    separateur: /\d(\s)\d{3}/.exec(m[1])?.[1] ?? ESPACE_FINE,
    suffixe: texte.slice(m.index + m[0].length),
  };
}

/** Écrit le compte à une part de sa course (0 au départ, 1 à l'arrivée), dans la forme du texte d'origine. */
export function ecrireCompte(compte: Compte, part: number): string {
  const p = Math.min(1, Math.max(0, part));
  const [entier, decimales] = (compte.valeur * p).toFixed(compte.decimales).split('.');
  const groupes = entier.replace(/\B(?=(\d{3})+(?!\d))/g, compte.separateur);
  return `${compte.prefixe}${groupes}${decimales ? `,${decimales}` : ''}${compte.suffixe}`;
}

/** Course d'un compte : départ vif, arrivée douce. */
export function courbeDeSortie(part: number): number {
  const p = Math.min(1, Math.max(0, part));
  return 1 - (1 - p) ** 3;
}

/** Lit une durée CSS (« 600ms », « 1.2s ») en millisecondes ; 0 si elle est vide ou illisible. */
export function lireDuree(valeur: string): number {
  const m = /^\s*(-?\d*\.?\d+)(ms|s)\s*$/.exec(valeur);
  if (!m) return 0;
  return Number(m[1]) * (m[2] === 's' ? 1000 : 1);
}
