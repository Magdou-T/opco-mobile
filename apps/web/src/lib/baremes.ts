// Dates de vérification par valeur et année des barèmes.
import { applyVarianteBranche } from '@opco/core';
import type { AlerteOpco, ChangementOpco, Confidence, OpcoData, VarianteBranche } from '@opco/core';
import { chiffresDeLaTaille, elementsDeTexte, libelleValeurAbsente, lignesDuBareme, sourceDuTexte, trierParNom } from './fiche';
import type { LigneBareme } from './fiche';
import { MENTION_DE_VERIFICATION, premierePhrase } from './format';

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

/** Année du référentiel (titre de /baremes-opco/, nom du jeu de données) : la plus récente des barèmes. */
export const ANNEE_DU_REFERENTIEL: number = Math.max(...Object.values(ANNEE_DES_BAREMES));

export function anneeDuBareme(slug: string): number {
  return ANNEE_DES_BAREMES[slug];
}

/** Vrai si l'année de la date dépasse celle du barème : le barème suivant n'est pas encore publié (évalué au build). */
export function enAttenteDuBaremeSuivant(slug: string, aujourdhui: Date): boolean {
  return aujourdhui.getUTCFullYear() > anneeDuBareme(slug);
}

// --- Lignes du tableau comparatif -----------------------------------------------------------------------------------

export type ColonneComparatif =
  | 'cout_horaire_inter'
  | 'cout_horaire_intra'
  | 'cout_horaire_metier'
  | 'budget_annuel'
  | 'prise_en_charge_salaires'
  | 'frais_annexes'
  | 'delai_validation';

/** Colonnes du tableau comparatif, dans l'ordre d'affichage. */
export const COLONNES_COMPARATIF: readonly { cle: ColonneComparatif; libelle: string }[] = [
  { cle: 'cout_horaire_inter', libelle: 'Coût horaire inter-entreprises' },
  { cle: 'cout_horaire_intra', libelle: 'Coût horaire intra-entreprise' },
  { cle: 'cout_horaire_metier', libelle: 'Coût horaire certifications' },
  { cle: 'budget_annuel', libelle: 'Budget annuel' },
  { cle: 'prise_en_charge_salaires', libelle: 'Prise en charge des salaires' },
  { cle: 'frais_annexes', libelle: 'Frais annexes' },
  { cle: 'delai_validation', libelle: 'Délai de validation' },
];

export interface CaseComparatif {
  texte: string;
  confiance: Confidence | null;
  source: string | null;
  date: string | null;
}

export interface LigneComparatif {
  slug: string;
  nom: string;
  annee: number;
  enAttente: boolean;
  verifieLe: string | null;
  source: string | null;
  cases: Record<ColonneComparatif, CaseComparatif>;
}

const SELON_BRANCHE = 'Selon branche';
const NON_PUBLIE = libelleValeurAbsente('non_publie', 'tableau');
const vide = (): CaseComparatif => ({ texte: NON_PUBLIE, confiance: null, source: null, date: null });

type PosteComparable = Parameters<typeof dateDeLaValeur>[0];

/** Case d'un poste du barème : montant, « Selon branche », ou la raison de l'absence de montant. */
function caseDuPoste(ligne: LigneBareme | undefined, poste: PosteComparable, opco: OpcoData): CaseComparatif {
  if (!ligne) return vide();
  const texte =
    ligne.confiance === 'depends_on_branche'
      ? SELON_BRANCHE
      : (ligne.montant ?? libelleValeurAbsente(ligne.absente === 'renvoi' || ligne.absente == null ? 'sans_montant_fixe' : ligne.absente, 'tableau'));
  return { texte, confiance: ligne.confiance, source: ligne.source, date: dateDeLaValeur(poste, opco) };
}

function budgetAnnuel(opco: OpcoData, lignes: LigneBareme[]): CaseComparatif {
  const ligne = lignes.find((l) => l.cle === 'budget_annuel_max');
  if (ligne && (ligne.montant != null || ligne.confiance === 'depends_on_branche')) return caseDuPoste(ligne, opco.budget_annuel_max, opco);
  const chiffre = (opco.plafonds_par_taille ?? []).some((p) => chiffresDeLaTaille(p).some((c) => c.libelle === 'Budget annuel'));
  if (!chiffre) return caseDuPoste(ligne, opco.budget_annuel_max, opco);
  return {
    texte: 'Selon la taille',
    confiance: opco.budget_annuel_max?.confidence ?? null,
    source: ligne?.source ?? opco.url_finance_page ?? null,
    date: dateDeLaValeur(opco.budget_annuel_max, opco),
  };
}

type PosteDeFrais = 'frais_transport' | 'frais_hebergement' | 'frais_restauration' | 'frais_annexes_pourcentage';

const POSTES_FRAIS: readonly [PosteDeFrais, string][] = [
  ['frais_transport', 'transport'],
  ['frais_hebergement', 'hébergement'],
  ['frais_restauration', 'restauration'],
  ['frais_annexes_pourcentage', 'forfait'],
];

/**
 * Frais annexes en un texte court, construit sur les quatre postes. Un poste « selon branche » donne « Selon branche » ;
 * sans chiffre, « sans montant fixe » si les postes sont exacts, « non publié » sinon. Source, date et confiance sont
 * ceux du poste qui fonde le texte (le premier chiffré, le premier selon branche ou le premier non exact).
 */
function fraisAnnexes(opco: OpcoData, lignes: LigneBareme[]): CaseComparatif {
  const postes = POSTES_FRAIS.flatMap(([cle, nom]) => {
    const ligne = lignes.find((l) => l.cle === cle);
    return ligne ? [{ cle, nom, ligne }] : [];
  });
  if (postes.length === 0) return vide();
  const depuis = (p: (typeof postes)[number], texte: string): CaseComparatif => ({
    texte,
    confiance: p.ligne.confiance,
    source: p.ligne.source,
    date: dateDeLaValeur(opco[p.cle], opco),
  });
  const selonBranche = postes.find((p) => p.ligne.confiance === 'depends_on_branche');
  if (selonBranche) return depuis(selonBranche, SELON_BRANCHE);
  const chiffres = postes.filter((p) => p.ligne.montant != null);
  if (chiffres.length > 0) {
    const texte = chiffres.map((p) => `${p.nom} ${p.ligne.montant}`).join(', ');
    return depuis(chiffres[0], texte.charAt(0).toUpperCase() + texte.slice(1));
  }
  const nonExact = postes.find((p) => p.ligne.confiance !== 'exact');
  return nonExact ? depuis(nonExact, NON_PUBLIE) : depuis(postes[0], libelleValeurAbsente('sans_montant_fixe', 'tableau'));
}

/** Délai de validation : texte libre ou objet { description, source_url } ; jamais « null ». */
function delaiValidation(opco: OpcoData): CaseComparatif {
  const element = elementsDeTexte(opco.delai_validation).find((e) => e.trim() !== '');
  if (!element) return { ...vide(), date: opco.derniere_verification ?? null };
  return { texte: premierePhrase(element), confiance: null, source: sourceDuTexte(opco.delai_validation), date: opco.derniere_verification ?? null };
}

/** Les sept cases du comparatif pour un barème (celui d'un OPCO, ou celui d'une branche une fois ses écarts appliqués). */
export function casesDuComparatif(opco: OpcoData): Record<ColonneComparatif, CaseComparatif> {
  const lignes = lignesDuBareme(opco, opco.prise_en_charge_salaires_mode, opco.frais_restauration_unite);
  const trouver = (cle: LigneBareme['cle']) => lignes.find((l) => l.cle === cle);
  return {
    cout_horaire_inter: caseDuPoste(trouver('cout_horaire_inter'), opco.cout_horaire_inter, opco),
    cout_horaire_intra: caseDuPoste(trouver('cout_horaire_intra'), opco.cout_horaire_intra, opco),
    cout_horaire_metier: caseDuPoste(trouver('cout_horaire_metier'), opco.cout_horaire_metier, opco),
    budget_annuel: budgetAnnuel(opco, lignes),
    prise_en_charge_salaires: caseDuPoste(trouver('prise_en_charge_salaires'), opco.prise_en_charge_salaires, opco),
    frais_annexes: fraisAnnexes(opco, lignes),
    delai_validation: delaiValidation(opco),
  };
}

/** Une ligne par OPCO, triée par nom : chaque case dit la même chose que la fiche de l'OPCO. */
export function lignesDuComparatif(opcos: readonly OpcoData[], aujourdhui: Date): LigneComparatif[] {
  return trierParNom(opcos).map((opco) => ({
    slug: opco.slug,
    nom: opco.name,
    annee: anneeDuBareme(opco.slug),
    enAttente: enAttenteDuBaremeSuivant(opco.slug, aujourdhui),
    verifieLe: opco.derniere_verification ?? null,
    source: opco.url_finance_page || null,
    cases: casesDuComparatif(opco),
  }));
}

// --- Branches publiées et échéances ---------------------------------------------------------------------------------

/** Variantes sans page propre : l'enveloppe AKTO épuisée n'a plus de barème à publier. */
export const VARIANTES_SANS_PAGE: readonly string[] = ['akto-pdc-2026-epuise'];

export interface BranchePubliee {
  opco: OpcoData;
  variante: VarianteBranche;
  /** Chemin de la page de la branche : /opco/<slug>/<id>/ */
  chemin: string;
  /** « {branche_nom} : barème {OPCO} {année} », sans numéro d'IDCC. */
  titre: string;
}

/** Une entrée par variante qui a une page, OPCO par nom puis ordre des données. */
export function branchesPubliees(opcos: readonly OpcoData[]): BranchePubliee[] {
  return trierParNom(opcos).flatMap((opco) =>
    (opco.variantes_branche ?? [])
      .filter((variante) => !VARIANTES_SANS_PAGE.includes(variante.id))
      .map((variante) => ({
        opco,
        variante,
        chemin: `/opco/${opco.slug}/${variante.id}/`,
        titre: `${variante.branche_nom} : barème ${opco.name} ${anneeDuBareme(opco.slug)}`,
      })),
  );
}

/** Les variantes sans page, à signaler dans la fiche de leur OPCO. */
export function avisSansPage(opcos: readonly OpcoData[]): { opco: OpcoData; variante: VarianteBranche }[] {
  return trierParNom(opcos).flatMap((opco) =>
    (opco.variantes_branche ?? []).filter((variante) => VARIANTES_SANS_PAGE.includes(variante.id)).map((variante) => ({ opco, variante })),
  );
}

/** Alertes de type échéance par OPCO (par nom), groupes vides retirés. */
export function echeancesPubliees(opcos: readonly OpcoData[]): { opco: OpcoData; alertes: AlerteOpco[] }[] {
  return trierParNom(opcos)
    .map((opco) => ({ opco, alertes: (opco.alertes ?? []).filter((a) => a.type === 'echeance') }))
    .filter((g) => g.alertes.length > 0);
}

// --- Changements décidés par les OPCO -------------------------------------------------------------------------------

/** Champs des données nommés en clair (journal des changements). */
const LIBELLES_DES_CHAMPS: Readonly<Record<string, string>> = {
  ...Object.fromEntries(COLONNES_COMPARATIF.map((c) => [c.cle, c.libelle])),
  budget_annuel_max: 'Budget annuel maximum',
  frais_transport: 'Frais de transport',
  frais_hebergement: "Frais d'hébergement",
  frais_restauration: 'Frais de restauration',
  frais_annexes_pourcentage: 'Frais annexes (forfait)',
};

/** Libellé d'un champ de données ; à défaut, son nom sans tirets bas, avec une majuscule. */
export function libelleDuChamp(champ: string): string {
  const connu = LIBELLES_DES_CHAMPS[champ];
  if (connu) return connu;
  const texte = champ.replace(/_/g, ' ').trim();
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

export interface ChangementAffiche {
  dateEffet: string;
  opco: { slug: string; nom: string };
  /** Branche visée (nom et page, si elle en a une) ; null pour le barème général de l'OPCO. */
  branche: { nom: string; chemin: string | null } | null;
  champ: string;
  avant: string;
  apres: string;
  source: string;
  extrait: string;
}

/** Les changements du journal prêts à afficher, dans son ordre : rien d'inventé quand un identifiant est inconnu. */
export function changementsAffiches(changements: readonly ChangementOpco[], opcos: readonly OpcoData[]): ChangementAffiche[] {
  return changements.map((c) => {
    const opco = opcos.find((o) => o.slug === c.opco);
    const variante = opco?.variantes_branche?.find((v) => v.id === c.branche);
    const branche =
      c.branche == null
        ? null
        : {
            nom: variante?.branche_nom ?? c.branche,
            chemin: variante && !VARIANTES_SANS_PAGE.includes(variante.id) ? `/opco/${c.opco}/${variante.id}/` : null,
          };
    return {
      dateEffet: c.date_effet,
      opco: { slug: c.opco, nom: opco?.name ?? c.opco },
      branche,
      champ: libelleDuChamp(c.champ),
      avant: c.avant,
      apres: c.apres,
      source: c.source_url,
      extrait: c.extrait,
    };
  });
}

// --- Fichier CSV ouvert ---------------------------------------------------------------------------------------------

/** Champ CSV (RFC 4180) : entre guillemets doublés dès qu'il contient « ; », un guillemet ou un saut de ligne. */
export function champCsv(texte: string): string {
  return /[;"\r\n]/.test(texte) ? `"${texte.replace(/"/g, '""')}"` : texte;
}

/**
 * Barèmes des OPCO en CSV (Licence Ouverte 2.0) : BOM pour Excel, séparateur « ; », fins de ligne CRLF. Une ligne par OPCO
 * (branche vide), puis une par branche publiée (IDCC séparés par des espaces), avec les mêmes sept cases que le comparatif.
 */
export function csvDesBaremes(opcos: readonly OpcoData[], aujourdhui: Date): string {
  const entete = ['opco', 'branche', 'idcc', 'annee', ...COLONNES_COMPARATIF.map((c) => c.libelle), 'source_url', 'verifie_le'];
  const ligne = (champs: (string | number | null)[]) => champs.map((c) => champCsv(c == null ? '' : String(c))).join(';');
  const lignesOpco = lignesDuComparatif(opcos, aujourdhui).map((l) =>
    ligne([l.nom, '', '', l.annee, ...COLONNES_COMPARATIF.map((c) => l.cases[c.cle].texte), l.source, l.verifieLe]),
  );
  const lignesBranche = branchesPubliees(opcos).map(({ opco, variante }) => {
    const cases = casesDuComparatif(applyVarianteBranche(opco, variante));
    return ligne([
      opco.name,
      variante.branche_nom,
      variante.idcc.join(' '),
      anneeDuBareme(opco.slug),
      ...COLONNES_COMPARATIF.map((c) => cases[c.cle].texte),
      variante.source_url,
      dateDeLaNote(variante.note) ?? opco.derniere_verification ?? null,
    ]);
  });
  return '\uFEFF' + [ligne(entete), ...lignesOpco, ...lignesBranche].join('\r\n') + '\r\n';
}
