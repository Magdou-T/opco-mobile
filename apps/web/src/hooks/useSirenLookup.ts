'use client';

import { parseResultatRechercheEntreprises } from '@opco/core';
import type { EntrepriseInfo } from '@opco/core';
import { useRechercheEntreprises } from './useRechercheEntreprises';
import type { RechercheEntreprises } from './useRechercheEntreprises';

/** Résultats lus par `parseResultatRechercheEntreprises` (la seule interprétation du résultat brut). */
const lireLesEntreprises = (bruts: Record<string, unknown>[]): EntrepriseInfo[] => bruts.map(parseResultatRechercheEntreprises);

/** Recherche d'entreprise du simulateur : l'API Recherche d'entreprises, résultats lus par le cœur. */
export function useSirenLookup(): RechercheEntreprises<EntrepriseInfo> {
  return useRechercheEntreprises(lireLesEntreprises);
}
