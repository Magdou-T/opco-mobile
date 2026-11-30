// ============================================================
// Table SIRET-OPCO de France compétences, lue ligne à ligne par l'API tabulaire de data.gouv.fr (CORS ouvert), pour le
// montant express de l'accueil. Le navigateur n'envoie que le SIRET ; aucune autre donnée, aucun identifiant.
//
// Sens des colonnes (dictionnaire de données « TABLE SIRO V2 », France compétences, 31/07/2025) :
// - OPCO_PROPRIETAIRE : l'OPCO de rattachement, compétent au regard de la déclaration sociale nominative ;
// - OPCO_GESTION : l'OPCO délégataire de gestion des demandes de prise en charge sur le territoire de l'établissement
//   (outre-mer seulement, AKTO dans la table), vide ailleurs.
// Une ligne sans OPCO propriétaire est un établissement « en anomalie déclarative » : connu, mais non rattaché.
//
// Module léger : aucune valeur de @opco/core, il part avec l'encart de l'accueil.
// ============================================================

export const RESSOURCE_TABLE_SIRET_OPCO = 'b2452a3d-7786-4a26-99c3-0389fbb3763e';

/** Ligne de la table pour un SIRET, OPCO traduits en slugs des fiches ; absent : aucune ligne ; erreur : pas de réponse lisible. */
export type LectureSiro =
  | { statut: 'trouve'; idcc: string | null; proprietaire: string | null; gestion: string | null }
  | { statut: 'absent' }
  | { statut: 'erreur' };

/** Libellés de la table, réduits (capitales, sans accent, apostrophe ni espace), vers les slugs des fiches OPCO. */
const SLUGS: Readonly<Record<string, string>> = {
  AFDAS: 'afdas',
  AKTO: 'akto',
  ATLAS: 'atlas',
  CONSTRUCTYS: 'constructys',
  LOPCOMMERCE: 'opcommerce',
  OPCOMMERCE: 'opcommerce',
  OCAPIAT: 'ocapiat',
  OPCO2I: 'opco2i',
  OPCOEP: 'opco-ep',
  OPCOMOBILITES: 'opco-mobilites',
  OPCOSANTE: 'opco-sante',
  UNIFORMATIONCOHESIONSOCIALE: 'uniformation',
  UNIFORMATION: 'uniformation',
};

/** Adresse de la ligne d'un SIRET dans l'API tabulaire. */
export function adresseTableSiretOpco(siret: string): string {
  return `https://tabular-api.data.gouv.fr/api/resources/${RESSOURCE_TABLE_SIRET_OPCO}/data/?SIRET__exact=${siret}`;
}

/** Slug de la fiche d'un OPCO nommé par la table ; null pour un libellé vide ou inconnu. */
export function slugDepuisNomSiro(nom: string | null): string | null {
  if (!nom) return null;
  const cle = nom
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  return SLUGS[cle] ?? null;
}

const texteOuNull = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);

/** Lecture d'une réponse de l'API tabulaire (`{ data: [...] }`) : première ligne, OPCO traduits. */
export function lireReponseSiro(json: unknown): LectureSiro {
  if (json == null || typeof json !== 'object' || !Array.isArray((json as { data?: unknown }).data)) return { statut: 'erreur' };
  const lignes = (json as { data: unknown[] }).data;
  if (lignes.length === 0) return { statut: 'absent' };
  const ligne = lignes[0];
  if (ligne == null || typeof ligne !== 'object') return { statut: 'erreur' };
  const l = ligne as Record<string, unknown>;
  return {
    statut: 'trouve',
    idcc: texteOuNull(l.IDCC),
    proprietaire: slugDepuisNomSiro(texteOuNull(l.OPCO_PROPRIETAIRE)),
    gestion: slugDepuisNomSiro(texteOuNull(l.OPCO_GESTION)),
  };
}

/**
 * Ligne de la table pour un SIRET de 14 chiffres (sinon `absent`, sans appel). Réseau en échec, statut HTTP d'erreur ou
 * réponse illisible : `erreur`. Une requête annulée par `signal` est relancée telle quelle (l'appelant l'ignore).
 */
export async function interrogerTableSiretOpco(siret: string, signal?: AbortSignal): Promise<LectureSiro> {
  if (!/^\d{14}$/.test(siret)) return { statut: 'absent' };
  try {
    const reponse = await fetch(adresseTableSiretOpco(siret), { method: 'GET', credentials: 'omit', signal });
    if (!reponse.ok) return { statut: 'erreur' };
    return lireReponseSiro(await reponse.json());
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') throw e;
    if (typeof DOMException !== 'undefined' && e instanceof DOMException && e.name === 'AbortError') throw e;
    return { statut: 'erreur' };
  }
}
