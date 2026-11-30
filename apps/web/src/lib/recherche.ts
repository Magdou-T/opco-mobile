// ============================================================
// Recherche d'entreprise : lecture de la saisie et présentation des résultats (fonctions pures, sans appel réseau).
// ============================================================

import { CODES_ECHAPPATOIRES } from '@opco/core';
export { numeroLisible, requeteRecherche } from './numeros';

/**
 * IDCC à afficher sous un résultat : sans les codes « échappatoires » de la DSN (9999 « absence de convention
 * collective », 5501, 5100, 9998), qui ne désignent aucune convention.
 */
export function idccAffichables(idccs: readonly string[]): string[] {
  return idccs.filter((idcc) => !(idcc in CODES_ECHAPPATOIRES));
}
