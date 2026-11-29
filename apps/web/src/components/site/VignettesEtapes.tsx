import type { CSSProperties, ReactNode } from 'react';
import { Etiquette } from '@/components/ui/Etiquette';
import { delai } from '@/lib/apparition';
import { INSECABLE } from '@/lib/insecable';

/**
 * Vignettes des trois étapes de la méthode (accueil) : de petites feuilles qui montrent le simulateur à l'œuvre, sur
 * l'exemple du plan de financement du haut de page (mêmes montants fictifs, étiquette « Exemple »). Décor muet pour les
 * lecteurs d'écran (`aria-hidden`) et retiré à l'impression (`.decor`) : le titre et le texte de l'étape disent tout.
 *
 * Le mouvement vient de la feuille de style (globals.css, section « Mouvement ») : chaque vignette vit dans une
 * `.scene` ; ses lignes `.scene-ligne` paraissent dans l'ordre de leur délai, le nom se tape lettre à lettre, les
 * montants `[data-compte]` se comptent, la barre s'emplit. Sans mouvement, la vignette s'affiche complète.
 */

const NOM_ENTREPRISE = 'Menuiserie Durand';
const COUT = `1${INSECABLE}750,00${INSECABLE}€`;
const MOITIE = `875,00${INSECABLE}€`;

function Vignette({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <div aria-hidden="true" className="decor mb-7 min-h-[10.75rem] border border-filet bg-feuille p-4 text-[0.8125rem]">
      <div className="flex items-center justify-between gap-3">
        <p className="font-mono text-[0.6875rem] tracking-[0.06em] text-ardoise uppercase">{titre}</p>
        <Etiquette className="tampon">Exemple</Etiquette>
      </div>
      {children}
    </div>
  );
}

/** Ligne libellé, pointillés, valeur ; `compte` : la valeur est un nombre qui se compte de zéro. */
function Ligne({ libelle, valeur, apres, compte = false }: { libelle: string; valeur: string; apres: number; compte?: boolean }) {
  return (
    <div className="ligne-montant scene-ligne" style={delai(apres)}>
      <span className="text-texte-doux">{libelle}</span>
      <span className="pointilles" />
      <span className="amount text-texte" data-compte={compte ? '' : undefined}>
        {valeur}
      </span>
    </div>
  );
}

/** Étape 1 : le nom de l'entreprise se tape dans le champ, la convention collective et l'OPCO suivent. */
function VignetteEntreprise() {
  const frappe = { '--lettres': NOM_ENTREPRISE.length, ...delai(450) } as CSSProperties;
  return (
    <Vignette titre="Entreprise">
      <div
        className="scene-ligne mt-3 flex h-10 items-center border-[1.5px] border-encre bg-papier px-3 font-mono text-sm text-texte"
        style={delai(150)}
      >
        <span className="frappe" style={frappe}>
          {NOM_ENTREPRISE}
        </span>
        <span className="curseur" style={delai(450)} />
      </div>
      <div className="mt-3.5 space-y-2">
        <Ligne libelle="Convention collective" valeur="retrouvée" apres={1550} />
        <Ligne libelle="OPCO" valeur="identifié" apres={1800} />
      </div>
    </Vignette>
  );
}

/** Étape 2 : les réponses se remplissent l'une après l'autre. */
function VignetteFormation() {
  return (
    <Vignette titre="Formation">
      <div className="mt-3.5 space-y-2">
        <Ligne libelle="Durée" valeur={`35${INSECABLE}h`} apres={150} compte />
        <Ligne libelle="Coût pédagogique" valeur={COUT} apres={450} compte />
        <Ligne libelle="Contrat" valeur="CDI" apres={750} />
        <Ligne libelle="Modalité" valeur="en présentiel" apres={1050} />
      </div>
    </Vignette>
  );
}

/** Étape 3 : coût, financé, reste à charge, puis la barre s'emplit jusqu'à la part financée. */
function VignettePlan() {
  return (
    <Vignette titre="Plan de financement">
      <div className="mt-3.5 space-y-2">
        <Ligne libelle="Coût" valeur={COUT} apres={150} compte />
        <Ligne libelle="Financé" valeur={MOITIE} apres={450} compte />
        <Ligne libelle="Reste à charge" valeur={MOITIE} apres={750} compte />
      </div>
      <div className="scene-ligne mt-4 flex h-3 border border-encre" style={delai(1050)}>
        <span className="scene-barre w-1/2 bg-prusse" style={delai(1200)} />
        <span className="w-1/2 bg-papier-fonce" />
      </div>
    </Vignette>
  );
}

const VIGNETTES = [VignetteEntreprise, VignetteFormation, VignettePlan];

/** Vignette de l'étape `rang` (0, 1 ou 2) de la méthode. */
export function VignetteEtape({ rang }: { rang: number }) {
  const Composant = VIGNETTES[rang];
  return Composant ? <Composant /> : null;
}
