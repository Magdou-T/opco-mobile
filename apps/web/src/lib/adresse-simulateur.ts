// Adresse du simulateur : ouverture sur un OPCO et une branche (référentiel des barèmes), ou sur ce que le montant
// express de l'accueil a saisi (convention collective, entreprise, durée, coût, type de formation).
import { normaliserIdcc, resolveIdccToOpco } from '@opco/core';
import type { OpcoData, WizardState } from '@opco/core';
import { coutsDeFormation } from './parcours';

/** Ce que l'adresse du simulateur peut porter. Chaque valeur est facultative. */
export interface ParametresSimulateur {
  opco?: string;
  branche?: string;
  /** Convention collective (IDCC) : ouvre le simulateur sur son OPCO et, si elle en a une, sa branche. */
  idcc?: string;
  /** SIREN ou SIRET : texte de la recherche d'entreprise, lancée à l'ouverture de l'étape Entreprise. */
  siren?: string;
  /** Texte libre (formulaire de l'accueil envoyé sans JavaScript) : même rôle que `siren`. */
  entreprise?: string;
  heures?: number;
  cout?: number;
  type?: 'transverse' | 'metier';
}

const ORDRE: readonly (keyof ParametresSimulateur)[] = ['opco', 'branche', 'idcc', 'siren', 'entreprise', 'heures', 'cout', 'type'];

/** Adresse du simulateur avec les paramètres donnés, dans un ordre fixe ; sans paramètre, la page du simulateur. */
export function adresseDuSimulateur(p: ParametresSimulateur): string {
  const params = new URLSearchParams();
  for (const cle of ORDRE) {
    const valeur = p[cle];
    if (valeur != null && valeur !== '') params.set(cle, String(valeur));
  }
  const requete = params.toString();
  return requete ? `/simulateur/?${requete}` : '/simulateur/';
}

/**
 * Nombre fini de l'adresse, entre `min` et `max` ; sinon null. Le formulaire de l'accueil envoyé sans JavaScript transmet
 * la saisie telle quelle : espaces (insécables compris), virgule décimale et symbole euro final sont acceptés.
 */
function nombreDansLesBornes(brut: string | null, min: number, max: number): number | null {
  const texte = (brut ?? '').replace(/\s/g, '').replace(/€$/, '').replace(',', '.');
  if (texte === '' || !/^\d+(?:\.\d+)?$/.test(texte)) return null;
  const n = Number(texte);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}

/**
 * État de départ du parcours demandé par l'adresse. Chaque valeur invalide est ignorée seule.
 * - `opco` (mode « OPCO connu ») et sa `branche` ; une branche qui n'est pas celle de l'OPCO est ignorée.
 * - `idcc`, sans `opco` valide : l'OPCO de la convention (table embarquée), sa branche si une variante la liste.
 * - `siren` (9 ou 14 chiffres, espaces retirés), sinon `entreprise` (2 à 120 caractères) : texte de la recherche.
 * - `heures` (1 à 10 000) et `cout` (1 à 10 000 000 € HT) : durée et coût de la formation, coût horaire déduit.
 * - `type` : `metier` (certification), `transverse` (formation non certifiante).
 */
export function etatDepuisAdresse(recherche: string, opcos: readonly OpcoData[]): Partial<WizardState> {
  const params = new URLSearchParams(recherche);
  const etat: Partial<WizardState> = {};

  const opco = opcos.find((o) => o.slug === params.get('opco'));
  if (opco) {
    etat.opcoKnown = true;
    etat.selectedOpcoSlug = opco.slug;
    const branche = params.get('branche');
    if (branche && (opco.variantes_branche ?? []).some((v) => v.id === branche)) etat.selectedBrancheId = branche;
  } else {
    const idcc = normaliserIdcc(params.get('idcc') ?? '');
    const rattachement = idcc ? resolveIdccToOpco([idcc])[0] : undefined;
    const opcoDeLaConvention = rattachement ? opcos.find((o) => o.slug === rattachement.opcoSlug) : undefined;
    if (idcc && opcoDeLaConvention) {
      etat.opcoKnown = true;
      etat.selectedOpcoSlug = opcoDeLaConvention.slug;
      etat.detectedIdcc = idcc;
      etat.idccEtablissements = [idcc];
      const variante = (opcoDeLaConvention.variantes_branche ?? []).find((v) => v.idcc.includes(idcc));
      if (variante) etat.selectedBrancheId = variante.id;
    }
  }

  const siren = (params.get('siren') ?? '').replace(/\s/g, '');
  const texte = (params.get('entreprise') ?? '').trim();
  if (/^(?:\d{9}|\d{14})$/.test(siren)) etat.companyName = siren;
  else if (texte.length >= 2 && texte.length <= 120) etat.companyName = texte;

  const heures = nombreDansLesBornes(params.get('heures'), 1, 10_000);
  const cout = nombreDansLesBornes(params.get('cout'), 1, 10_000_000);
  if (heures != null || cout != null) Object.assign(etat, coutsDeFormation(cout, heures));

  const type = params.get('type');
  if (type === 'metier') etat.formationType = 'certification';
  else if (type === 'transverse') etat.formationType = 'non_certifiante';

  return etat;
}
