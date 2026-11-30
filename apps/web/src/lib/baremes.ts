// Dates de vérification par valeur et année des barèmes.
import type { OpcoData } from '@opco/core';
import { MENTION_DE_VERIFICATION } from './format';

const DATE_ISO = /\b(\d{4})-(\d{2})-(\d{2})\b/g;
const DATE_FR = /\b(\d{2})\/(\d{2})\/(\d{4})\b/g;

/** La parenthèse finale « (vérifié le … ) » ; à défaut (parenthèses imbriquées), tout depuis la dernière ouverture. */
function mentionFinale(note: string): string | null {
  const m = MENTION_DE_VERIFICATION.exec(note);
  if (m) return m[0];
  const debut = Math.max(note.lastIndexOf('(vérifié'), note.lastIndexOf('(relu'));
  return debut >= 0 && note.trimEnd().endsWith(')') ? note.slice(debut) : null;
}

/** Date ISO la plus récente citée dans la mention finale de vérification de la note, ou null. */
export function dateDeLaNote(note: string | undefined): string | null {
  const mention = note ? mentionFinale(note) : null;
  if (!mention) return null;
  const dates = [
    ...[...mention.matchAll(DATE_ISO)].map((d) => `${d[1]}-${d[2]}-${d[3]}`),
    ...[...mention.matchAll(DATE_FR)].map((d) => `${d[3]}-${d[2]}-${d[1]}`),
  ];
  return dates.length ? dates.sort().at(-1)! : null;
}

/** Date de vérification d'une valeur : celle de sa note, sinon celle de l'OPCO. */
export function dateDeLaValeur(
  valeur: { note?: string } | null | undefined,
  opco: Pick<OpcoData, 'derniere_verification'>,
): string | null {
  return dateDeLaNote(valeur?.note) ?? opco.derniere_verification ?? null;
}

/** Année du barème en vigueur par OPCO (mise à jour par la veille). */
export const ANNEE_DES_BAREMES: Readonly<Record<string, number>> = {
  afdas: 2026,
  akto: 2026,
  atlas: 2026,
  constructys: 2026,
  ocapiat: 2026,
  'opco-ep': 2026,
  'opco-mobilites': 2026,
  'opco-sante': 2026,
  opco2i: 2026,
  opcommerce: 2026,
  uniformation: 2026,
};

export function anneeDuBareme(slug: string): number {
  return ANNEE_DES_BAREMES[slug];
}

/** Vrai si l'année de la date dépasse celle du barème : le barème suivant n'est pas encore publié (évalué au build). */
export function enAttenteDuBaremeSuivant(slug: string, aujourdhui: Date): boolean {
  return aujourdhui.getUTCFullYear() > anneeDuBareme(slug);
}
