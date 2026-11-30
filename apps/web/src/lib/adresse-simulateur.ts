// Adresse du simulateur : ouverture sur un OPCO et une branche.
import type { OpcoData, WizardState } from '@opco/core';

/** Adresse du simulateur ouvert sur un OPCO (et, s'il y en a une, sa branche). */
export function adresseDuSimulateur(p: { opco: string; branche?: string }): string {
  const params = new URLSearchParams({ opco: p.opco });
  if (p.branche) params.set('branche', p.branche);
  return `/simulateur/?${params.toString()}`;
}

/**
 * État de départ du parcours demandé par l'adresse : l'OPCO (mode « OPCO connu ») et sa branche. Un OPCO inconnu
 * ou absent ne donne rien ; une branche qui n'est pas celle de l'OPCO est ignorée.
 */
export function etatDepuisAdresse(recherche: string, opcos: readonly OpcoData[]): Partial<WizardState> {
  const params = new URLSearchParams(recherche);
  const opco = opcos.find((o) => o.slug === params.get('opco'));
  if (!opco) return {};
  const etat: Partial<WizardState> = { opcoKnown: true, selectedOpcoSlug: opco.slug };
  const branche = params.get('branche');
  if (branche && (opco.variantes_branche ?? []).some((v) => v.id === branche)) etat.selectedBrancheId = branche;
  return etat;
}
