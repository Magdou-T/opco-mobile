// ============================================================
// Montant express de l'accueil (conception du référentiel des barèmes, section 8) : fonctions pures, chargées par
// `import()` depuis l'encart (components/accueil/MontantExpress.tsx) pour que le lot initial de l'accueil n'embarque ni
// le calcul ni les données des OPCO (garde : tests/modules.test.ts).
//
// - L'OPCO vient de la Table SIRET-OPCO quand elle répond (certitude « confirme »), sinon de la convention collective
//   (`resoudreOpco` sur la table embarquée), et le repli est signalé. Deux OPCO différents dans la table : aucun montant.
// - Tout montant sort d'un seul appel à `calculateFunding`. Rien n'est recalculé ici : le plafond horaire n'est affiché
//   que s'il explique le montant du moteur, au centime près.
// - Pas de montant quand le moteur n'en établit pas un sur un barème publié : plafond « selon branche », 50 salariés et
//   plus, prise en charge nulle (enveloppe épuisée).
// ============================================================

import {
  EMBEDDED_IDCC,
  EMBEDDED_NAF,
  EMBEDDED_OPCOS,
  applyVarianteBranche,
  calculateFunding,
  createInitialWizardState,
  estEntreprise50Plus,
  normaliserIdcc,
  parseResultatRechercheEntreprises,
  resolveVarianteBranche,
  resoudreOpco,
} from '@opco/core';
import type { CertitudeOpco, CompanySize, Confidence, EntrepriseInfo, OpcoData, ResolutionOpco } from '@opco/core';
import { adresseDuSimulateur } from './adresse-simulateur';
import { anneeDuBareme, cheminDeLaBranche, dateDeLaNote, dateDeLaValeur, enAttenteDuBaremeSuivant } from './baremes';
import { entreeDeResolution, texteDuResolveur } from './entreprise';
import { dateFr, texteMoteur, typo } from './format';
import { coutsDeFormation } from './parcours';
import type { LectureSiro } from './table-siret-opco';

export type TypeDeFormation = 'transverse' | 'metier';

/**
 * Résultats bruts de l'API Recherche d'entreprises lus par le cœur. L'encart de l'accueil passe par ici, chargé à la
 * demande, plutôt que par `useSirenLookup` : son lot initial n'importe aucune valeur de @opco/core.
 */
export function lireEntreprises(bruts: Record<string, unknown>[]): EntrepriseInfo[] {
  return bruts.map(parseResultatRechercheEntreprises);
}

export interface SaisieMontantExpress {
  /** Entreprise choisie dans les suggestions (null en mode convention collective). */
  entreprise: EntrepriseInfo | null;
  /** SIRET envoyé à la Table SIRET-OPCO (saisi, sinon celui du siège) ; null s'il n'y en a pas. */
  siret: string | null;
  /** Mode « Je connais ma convention collective ». */
  idcc: string | null;
  /** Réponse de la Table SIRET-OPCO ; null : la table n'a pas été interrogée. */
  siro: LectureSiro | null;
  /** Durée en heures, plus de 0 (validée par l'encart). */
  heures: number;
  /** Coût HT pour une personne, plus de 0 (validé par l'encart). */
  cout: number;
  type: TypeDeFormation;
}

/** Table SIRET-OPCO interrogée sans réponse utile : `injoignable` (erreur), `sans-reponse` (absente, anomalie, OPCO inconnu). */
export type Repli = 'injoignable' | 'sans-reponse' | null;

export type Identification =
  | {
      statut: 'retenu';
      opcoSlug: string;
      idcc: string | null;
      certitude: CertitudeOpco;
      origine: 'table-siret-opco' | 'convention';
      repli: Repli;
      /** Phrase affichée sous le nom de l'OPCO. */
      libelle: string;
    }
  | { statut: 'divergent'; proprietaire: string; gestion: string }
  | { statut: 'inconnu'; motif: string; repli: Repli };

export interface OpcoAffiche {
  slug: string;
  nom: string;
}

export type IssueMontantExpress =
  | {
      type: 'montant';
      opco: OpcoAffiche;
      branche: string | null;
      /** Page de la branche, sinon fiche de l'OPCO. */
      cheminBareme: string;
      certitude: string;
      cout: number;
      heures: number;
      /** Plafond horaire, affiché seulement s'il explique le montant. */
      plafondHoraire: number | null;
      pedagogie: { finance: number; reste: number; confiance: Confidence };
      /** Salaires que l'OPCO peut rembourser en plus (plus de 0), sinon null. */
      salaires: number | null;
      fraisAnnexesPrevus: boolean;
      source: { url: string; date: string | null };
      annee: number;
      enAttente: boolean;
      hypotheses: string;
      /** Avertissements du moteur qui pèsent sur ce montant (enveloppe des 50 salariés et plus, enveloppe épuisée). */
      avertissements: string[];
      adresseSimulateur: string;
    }
  | {
      type: 'sans-montant';
      raison: 'divergent' | 'inconnu' | 'sans-bareme' | 'pdc-ferme' | 'aucune-prise-en-charge';
      titre: string;
      message: string;
      opco: OpcoAffiche | null;
      branche: string | null;
      certitude: string | null;
      adresseSimulateur: string;
      ficheOpco: string | null;
    };

const opcoParSlug = (slug: string): OpcoData | undefined => EMBEDDED_OPCOS.find((o) => o.slug === slug);
const nomDeLOpco = (slug: string): string => opcoParSlug(slug)?.name ?? slug;

function phraseDeCertitude(origine: 'table-siret-opco' | 'convention', certitude: CertitudeOpco, idcc: string | null, repli: Repli): string {
  const convention = idcc ? ` (IDCC ${idcc})` : '';
  if (origine === 'table-siret-opco') return typo(`OPCO confirmé par la Table SIRET-OPCO de France compétences${convention}.`);
  const base =
    idcc != null
      ? `D'après la convention collective${convention}${certitude === 'a_confirmer' ? ', rattachement à confirmer' : ''}.`
      : "D'après le code d'activité de l'entreprise, rattachement à confirmer.";
  const suite =
    repli === 'injoignable'
      ? ' Table SIRET-OPCO injoignable : rattachement à confirmer.'
      : repli === 'sans-reponse'
        ? " La Table SIRET-OPCO ne donne pas d'OPCO pour cet établissement : rattachement à confirmer."
        : '';
  return typo(base + suite);
}

/**
 * OPCO de l'entreprise ou de la convention saisie. La Table SIRET-OPCO l'emporte quand elle donne un OPCO propriétaire ;
 * ses deux colonnes remplies et différentes : `divergent`. Sinon, la convention collective (`resoudreOpco`).
 */
export function identifierOpco(s: Pick<SaisieMontantExpress, 'entreprise' | 'idcc' | 'siro'>): Identification {
  const { siro } = s;
  if (siro?.statut === 'trouve' && siro.proprietaire) {
    if (siro.gestion && siro.gestion !== siro.proprietaire) {
      return { statut: 'divergent', proprietaire: nomDeLOpco(siro.proprietaire), gestion: nomDeLOpco(siro.gestion) };
    }
    const idcc = siro.idcc ? normaliserIdcc(siro.idcc) : null;
    return {
      statut: 'retenu',
      opcoSlug: siro.proprietaire,
      idcc,
      certitude: 'confirme',
      origine: 'table-siret-opco',
      repli: null,
      libelle: phraseDeCertitude('table-siret-opco', 'confirme', idcc, null),
    };
  }
  const repli: Repli = siro == null ? null : siro.statut === 'erreur' ? 'injoignable' : 'sans-reponse';

  let resolution: ResolutionOpco | null = null;
  if (s.idcc) resolution = resoudreOpco({ idccs: [s.idcc] }, EMBEDDED_IDCC);
  else if (s.entreprise) resolution = resoudreOpco(entreeDeResolution(s.entreprise), EMBEDDED_IDCC, EMBEDDED_NAF);
  if (!resolution) return { statut: 'inconnu', motif: 'Saisissez une entreprise ou une convention collective.', repli };
  if (!resolution.opcoSlug || !opcoParSlug(resolution.opcoSlug)) {
    return { statut: 'inconnu', motif: texteDuResolveur(resolution.motif), repli };
  }
  return {
    statut: 'retenu',
    opcoSlug: resolution.opcoSlug,
    idcc: resolution.idccRetenu,
    certitude: resolution.certitude,
    origine: 'convention',
    repli,
    libelle: phraseDeCertitude('convention', resolution.certitude, resolution.idccRetenu, repli),
  };
}

/** Barème appliqué à l'OPCO retenu (variante de branche comprise) et sa variante. */
function baremeRetenu(opco: OpcoData, idcc: string | null) {
  const variante = resolveVarianteBranche(opco, { selectedBrancheId: null, detectedIdcc: idcc });
  return { variante, bareme: variante ? applyVarianteBranche(opco, variante) : opco };
}

const tailleDuCalcul = (taille: CompanySize | null): CompanySize => taille ?? 'less_11';

/**
 * Le choix « transverse / métier » change-t-il le plafond ? Oui quand le barème publie deux coûts horaires différents
 * et qu'aucun plafond propre à la taille ne les remplace.
 */
export function typeDistingue(id: Identification, taille: CompanySize | null): boolean {
  if (id.statut !== 'retenu') return false;
  const opco = opcoParSlug(id.opcoSlug);
  if (!opco) return false;
  const { bareme } = baremeRetenu(opco, id.idcc);
  const plafondDeTaille = (bareme.plafonds_par_taille ?? []).find((p) => p.taille === tailleDuCalcul(taille))?.cout_horaire_max;
  if (plafondDeTaille != null) return false;
  const inter = bareme.cout_horaire_inter.value;
  const metier = bareme.cout_horaire_metier.value;
  return inter != null && metier != null && inter !== metier;
}

/** « Intitulé de la convention · OPCO » pour un IDCC saisi ; null si la convention n'est pas dans la table. */
export function libelleDeConvention(saisie: string): string | null {
  const idcc = normaliserIdcc(saisie);
  const entree = idcc ? EMBEDDED_IDCC[idcc] : undefined;
  if (!idcc || !entree) return null;
  const { opcoSlug } = resoudreOpco({ idccs: [idcc] }, EMBEDDED_IDCC);
  return opcoSlug ? `${entree.titre} · ${nomDeLOpco(opcoSlug)}` : entree.titre;
}

const LIBELLES_TAILLE: Record<CompanySize, string> = {
  less_11: 'Entreprise de moins de 11 salariés',
  '11_49': 'Entreprise de 11 à 49 salariés',
  '50_299': 'Entreprise de 50 à 299 salariés',
  '300_plus': 'Entreprise de 300 salariés et plus',
};

function hypotheses(taille: CompanySize | null, type: TypeDeFormation): string {
  const effectif = taille ? `${LIBELLES_TAILLE[taille]} (tranche INSEE)` : 'Effectif inconnu : calcul fait pour moins de 11 salariés';
  const formation = type === 'metier' ? 'formation métier (certification)' : 'formation transverse';
  return typo(`${effectif}, 1 salarié formé, ${formation} en présentiel, sans frais de déplacement. L'OPCO décide après étude de la demande.`);
}

const auCentime = (n: number): number => Math.round(n * 100);

/** Prise en charge des frais pédagogiques pour la saisie : un seul calcul, par `calculateFunding`. */
export function montantExpress(s: SaisieMontantExpress, aujourdhui: Date): IssueMontantExpress {
  const id = identifierOpco(s);
  const taille = s.entreprise?.tailleSuggeree ?? null;
  const adresseSimulateur = adresseDuSimulateur({
    ...(s.idcc ? { idcc: s.idcc } : s.entreprise ? { siren: s.siret ?? s.entreprise.siren } : {}),
    heures: s.heures,
    cout: s.cout,
    type: s.type,
  });

  if (id.statut === 'divergent') {
    return {
      type: 'sans-montant',
      raison: 'divergent',
      titre: 'Deux OPCO pour cet établissement',
      message: typo(
        `La Table SIRET-OPCO rattache cet établissement à ${id.proprietaire}, et confie la gestion de ses demandes à ${id.gestion} ` +
          "(cas des établissements d'outre-mer). Nous ne donnons pas de montant express dans ce cas.",
      ),
      opco: null,
      branche: null,
      certitude: null,
      adresseSimulateur,
      ficheOpco: null,
    };
  }
  if (id.statut === 'inconnu') {
    return {
      type: 'sans-montant',
      raison: 'inconnu',
      titre: 'OPCO non identifié',
      message: id.motif,
      opco: null,
      branche: null,
      certitude: null,
      adresseSimulateur,
      ficheOpco: null,
    };
  }

  const opco = opcoParSlug(id.opcoSlug)!;
  const affiche: OpcoAffiche = { slug: opco.slug, nom: opco.name };
  const ficheOpco = `/opco/${opco.slug}/`;
  const idccs = id.idcc ? [id.idcc] : [...(s.entreprise?.idccs ?? [])];
  const resultat = calculateFunding(opco, {
    ...createInitialWizardState(),
    projetType: 'formation_salarie',
    opcoKnown: true,
    selectedOpcoSlug: opco.slug,
    detectedIdcc: id.idcc,
    idccEtablissements: idccs,
    companySize: tailleDuCalcul(taille),
    contractType: 'cdi',
    formationType: s.type === 'metier' ? 'certification' : 'non_certifiante',
    ...coutsDeFormation(s.cout, s.heures),
  });
  const pedagogie = resultat.lines.find((l) => l.poste === 'pedagogie')!;
  const sansMontant = (raison: 'sans-bareme' | 'pdc-ferme' | 'aucune-prise-en-charge', titre: string, message: string): IssueMontantExpress => ({
    type: 'sans-montant',
    raison,
    titre,
    message,
    opco: affiche,
    branche: resultat.brancheAppliquee,
    certitude: id.libelle,
    adresseSimulateur,
    ficheOpco,
  });

  if (resultat.pdcFerme) return sansMontant('pdc-ferme', '50 salariés et plus', texteMoteur(resultat.warnings[0] ?? ''));
  if (pedagogie.confidence === 'depends_on_branche') {
    return sansMontant(
      'sans-bareme',
      'Pas de plafond horaire publié',
      typo(`${opco.name} ne publie pas de coût horaire pour cette situation : nous ne chiffrons pas plutôt que d'inventer un montant.`),
    );
  }
  const epuisees = resultat.alertes.filter((a) => a.type === 'fonds_epuises');
  const phraseEpuisee = (branche: string, verifieLe: string): string =>
    typo(`${opco.name} signale que l'enveloppe de la branche « ${branche} » est épuisée (vérifié le ${dateFr(verifieLe)}).`);
  if (pedagogie.fundedAmount <= 0) {
    return sansMontant(
      'aucune-prise-en-charge',
      'Aucune prise en charge sur ce barème',
      epuisees.length > 0
        ? phraseEpuisee(epuisees[0].branche, epuisees[0].verifie_le)
        : typo(`${opco.name} ne prend rien en charge sur ce barème pour cette situation.`),
    );
  }
  // Le montant s'affiche, mais le moteur le nuance : enveloppe propre aux 50 salariés et plus (fonds conventionnels ou
  // volontaires, soumis aux fonds disponibles), enveloppe de branche épuisée. Textes du moteur ou des données, rien d'inventé.
  const avertissements = [
    ...(estEntreprise50Plus(tailleDuCalcul(taille))
      ? resultat.warnings.filter((w) => w.startsWith('Entreprise de 50 salariés et plus')).map(texteMoteur)
      : []),
    ...epuisees.map((a) => phraseEpuisee(a.branche, a.verifie_le) + ' La prise en charge peut être refusée.'),
  ];

  const { variante, bareme } = baremeRetenu(opco, id.idcc);
  const plafondDeTaille = (bareme.plafonds_par_taille ?? []).find((p) => p.taille === tailleDuCalcul(taille))?.cout_horaire_max ?? null;
  const champ = s.type === 'metier' && bareme.cout_horaire_metier.value != null ? 'cout_horaire_metier' : 'cout_horaire_inter';
  const plafond = plafondDeTaille ?? bareme[champ].value;
  const plafondHoraire =
    plafond != null && plafond > 0 && auCentime(Math.min(s.cout, plafond * s.heures)) === auCentime(pedagogie.fundedAmount) ? plafond : null;
  const date =
    plafondDeTaille == null && bareme[champ].source_url === pedagogie.sourceUrl
      ? dateDeLaValeur(bareme[champ], opco)
      : (dateDeLaNote(variante?.note) ?? opco.derniere_verification ?? null);
  const salaires = resultat.lines.find((l) => l.poste === 'salaires')?.fundedAmount ?? 0;
  const fraisAnnexesPrevus = [bareme.frais_annexes_pourcentage, bareme.frais_transport, bareme.frais_hebergement, bareme.frais_restauration].some(
    (v) => v?.value != null && v.value > 0,
  );

  return {
    type: 'montant',
    opco: affiche,
    branche: resultat.brancheAppliquee,
    cheminBareme: (variante && cheminDeLaBranche(opco, variante)) || ficheOpco,
    certitude: id.libelle,
    cout: s.cout,
    heures: s.heures,
    plafondHoraire,
    // `+ 0` : jamais de « -0 », qui s'afficherait avec son signe moins.
    pedagogie: { finance: pedagogie.fundedAmount, reste: Math.max(0, pedagogie.remainder) + 0, confiance: pedagogie.confidence },
    salaires: salaires > 0 ? salaires : null,
    fraisAnnexesPrevus,
    source: { url: pedagogie.sourceUrl, date },
    annee: anneeDuBareme(opco.slug),
    enAttente: enAttenteDuBaremeSuivant(opco.slug, aujourdhui),
    hypotheses: hypotheses(taille, s.type),
    avertissements,
    adresseSimulateur,
  };
}
