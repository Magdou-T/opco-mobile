import Link from 'next/link';
import { ConfidenceBadge } from '@/components/ui/ConfidenceBadge';
import { Icon } from '@/components/ui/Icon';
import { COLONNES_COMPARATIF } from '@/lib/baremes';
import type { CaseComparatif, ColonneComparatif, LigneComparatif } from '@/lib/baremes';
import { cx } from '@/lib/cx';
import { dateFr, de } from '@/lib/format';

type Colonne = (typeof COLONNES_COMPARATIF)[number];
type Affichage = 'tableau' | 'blocs';

/** Une case commence par un chiffre : c'est un montant (« 40 €/h », « 4 800 €/an »), en DM Mono. */
const estUnMontant = (texte: string): boolean => /^\d/.test(texte);

/** « barème 2026, en attente de la publication 2027 » : la ligne garde le barème de l'an passé (spec 8.3). */
const mentionDAttente = (l: LigneComparatif): string => `barème ${l.annee}, en attente de la publication ${l.annee + 1}`;

/**
 * Une case du comparatif : son texte (un montant en DM Mono ; « Selon branche » renvoie aux branches de l'OPCO plus bas),
 * l'étiquette de fiabilité quand elle est connue, puis un lien discret vers la source officielle. L'étiquette
 * « Selon branche » n'est pas répétée à côté du lien qui porte déjà ces mots. Jamais « null » : une valeur absente
 * s'écrit « non publié » ou « sans montant fixe » (lib/baremes.ts). Le délai de validation, une phrase entière, s'écrit
 * plus petit. Cibles de 24 px dans le tableau, de 44 px dans les blocs (sous 1 024 px).
 */
function Case({
  valeur,
  colonne,
  ligne,
  ancreDesBranches,
  affichage,
}: {
  valeur: CaseComparatif;
  colonne: Colonne;
  ligne: LigneComparatif;
  ancreDesBranches: string;
  affichage: Affichage;
}) {
  const cible = affichage === 'blocs' ? 'min-h-11' : 'min-h-6';
  const selonBranche = valeur.confiance === 'depends_on_branche';
  return (
    <div className={cx('flex flex-wrap gap-x-3 gap-y-1', affichage === 'tableau' ? 'flex-col items-start' : 'items-center')}>
      {selonBranche ? (
        <a href={ancreDesBranches} className={cx('lien inline-flex items-center', cible)}>
          {valeur.texte}
          <span className="sr-only">, voir les branches {de(ligne.nom)}</span>
        </a>
      ) : (
        <span
          className={cx(
            'leading-snug [overflow-wrap:anywhere]',
            estUnMontant(valeur.texte) ? 'amount text-texte' : 'text-texte-doux',
            colonne.cle === 'delai_validation' && affichage === 'tableau' && 'text-[0.8125rem]',
          )}
        >
          {valeur.texte}
        </span>
      )}
      {valeur.confiance && !selonBranche && <ConfidenceBadge confidence={valeur.confiance} />}
      {valeur.source && (
        <a
          href={valeur.source}
          target="_blank"
          rel="noopener noreferrer"
          title={`Voir la source officielle : ${valeur.source}`}
          className={cx('lien inline-flex items-center gap-1 text-xs', cible)}
        >
          Source
          <Icon name="lien-externe" className="size-3" strokeWidth={2} />
          <span className="sr-only">
            {' '}
            ({colonne.libelle}, {ligne.nom}, nouvel onglet)
          </span>
        </a>
      )}
    </div>
  );
}

/** Nom de l'OPCO, lien vers sa fiche. */
function NomDeLOpco({ ligne, affichage }: { ligne: LigneComparatif; affichage: Affichage }) {
  return (
    <Link
      href={`/opco/${ligne.slug}/`}
      className={cx('lien font-semibold', affichage === 'blocs' ? 'inline-flex min-h-11 items-center text-xl' : 'text-[0.9375rem]')}
    >
      {ligne.nom}
    </Link>
  );
}

/** Mention d'attente du barème suivant (seulement quand elle s'applique) et date de vérification de l'OPCO. */
function EtatDuBareme({ ligne }: { ligne: LigneComparatif }) {
  return (
    <>
      {ligne.enAttente && (
        <span className="mt-1 block text-xs leading-snug font-medium text-texte-doux">{mentionDAttente(ligne)}</span>
      )}
      {ligne.verifieLe && (
        <span className="mt-1 block font-mono text-xs leading-snug font-normal text-texte-discret">
          vérifié le {dateFr(ligne.verifieLe)}
        </span>
      )}
    </>
  );
}

/**
 * Comparatif des barèmes des OPCO, rendu par le serveur en deux présentations (les montants restent du texte dans le
 * HTML) :
 * - à partir de 1 024 px, un vrai tableau à disposition fixe, sans défilement horizontal : l'OPCO en titre de ligne,
 *   sept colonnes ; en-tête collant sous celui du site (cadre `overflow-clip`, pas `overflow-hidden`) ;
 * - en dessous, un bloc par OPCO, liste de définitions (colonne, valeur), lisible à 320 px.
 * Huit colonnes ne tiennent pas lisiblement entre 768 et 1 023 px : les blocs y restent.
 * `ancres` : adresse des branches de chaque OPCO (slug vers ancre), cible de « Selon branche ».
 */
export function TableauComparatif({
  lignes,
  legende,
  ancres,
}: {
  lignes: readonly LigneComparatif[];
  legende: string;
  ancres: Readonly<Record<string, string>>;
}) {
  const ancre = (slug: string) => ancres[slug] ?? `/opco/${slug}/#branches`;
  return (
    <>
      <div className="revele hidden lg:block">
        <div className="overflow-clip rounded-carte border border-filet bg-feuille">
          <table className="w-full table-fixed border-collapse text-sm [hyphens:auto]">
            <caption className="sr-only">{legende}</caption>
            <colgroup>
              <col className="w-[12%]" />
              <col className="w-[10%]" />
              <col className="w-[10%]" />
              <col className="w-[10%]" />
              <col className="w-[10.5%]" />
              <col className="w-[10.5%]" />
              <col className="w-[13%]" />
              <col />
            </colgroup>
            <thead>
              <tr>
                {[{ cle: 'opco', libelle: 'OPCO' }, ...COLONNES_COMPARATIF].map((c) => (
                  <th
                    key={c.cle}
                    scope="col"
                    className="sticky top-(--hauteur-entete) z-10 bg-papier-fonce px-2 py-3 text-left align-bottom text-xs leading-snug font-semibold text-texte-discret shadow-[inset_0_-1px_0_var(--filet)] xl:px-3"
                  >
                    {c.libelle}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-filet">
              {lignes.map((l) => (
                <tr key={l.slug} className="align-top">
                  <th scope="row" className="px-2 py-3 text-left font-normal xl:px-3">
                    <NomDeLOpco ligne={l} affichage="tableau" />
                    <EtatDuBareme ligne={l} />
                  </th>
                  {COLONNES_COMPARATIF.map((c) => (
                    <td key={c.cle} className="px-2 py-3 xl:px-3">
                      <Case valeur={l.cases[c.cle]} colonne={c} ligne={l} ancreDesBranches={ancre(l.slug)} affichage="tableau" />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ul aria-label={legende} className="space-y-4 lg:hidden">
        {lignes.map((l) => (
          <li key={l.slug} className="revele rounded-carte border border-filet bg-feuille p-4 break-inside-avoid sm:p-5">
            <h3 className="leading-tight">
              <NomDeLOpco ligne={l} affichage="blocs" />
            </h3>
            <p>
              <EtatDuBareme ligne={l} />
            </p>
            <dl className="mt-3 divide-y divide-filet border-t border-filet">
              {COLONNES_COMPARATIF.map((c) => (
                <div key={c.cle} className="grid gap-1 py-2.5 sm:grid-cols-[11rem_minmax(0,1fr)] sm:items-baseline sm:gap-4">
                  <dt className="text-sm font-semibold text-texte">{c.libelle}</dt>
                  <dd className="min-w-0 text-sm">
                    <Case valeur={l.cases[c.cle]} colonne={c} ligne={l} ancreDesBranches={ancre(l.slug)} affichage="blocs" />
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}
