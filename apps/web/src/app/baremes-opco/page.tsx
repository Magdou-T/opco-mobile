import type { Metadata } from 'next';
import Link from 'next/link';
import { CHANGEMENTS_OPCO, EMBEDDED_OPCOS } from '@opco/core';
import { TableauComparatif } from '@/components/baremes/TableauComparatif';
import { ListeIdcc } from '@/components/opco/ListeIdcc';
import { TexteDonnees } from '@/components/opco/TexteDonnees';
import { DonneesStructurees } from '@/components/site/DonneesStructurees';
import { FilDAriane } from '@/components/site/FilDAriane';
import { TitreDeSection } from '@/components/site/TitreDeSection';
import { ElementAlerte } from '@/components/ui/AlertesOpco';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { ConfidenceBadge } from '@/components/ui/ConfidenceBadge';
import { Icon } from '@/components/ui/Icon';
import { SourceBadge } from '@/components/ui/SourceBadge';
import { adresseDuSimulateur } from '@/lib/adresse-simulateur';
import {
  ANNEE_DU_REFERENTIEL,
  avisSansPage,
  branchesPubliees,
  changementsAffiches,
  dateDeLaNote,
  echeancesPubliees,
  lignesDuComparatif,
} from '@/lib/baremes';
import { delai } from '@/lib/apparition';
import { adresseAbsolue, grapheDePage, LICENCE_OUVERTE, noeudJeuDeDonnees } from '@/lib/donnees-structurees';
import { trierParNom } from '@/lib/fiche';
import { dateFr, de, premierePhrase, texteFr, typo, verificationLaPlusRecente } from '@/lib/format';
import { PAGES, metadonnees } from '@/lib/metadonnees';

export const metadata: Metadata = metadonnees(PAGES.baremes);

/** Adresse du fichier ouvert, écrit au build par la route voisine (baremes-opco.csv/route.ts). */
const CSV = `${PAGES.baremes.chemin}baremes-opco.csv`;

/** Classes d'une section : filet encre tracé au-dessus du titre, comme les fiches et les guides. */
const SECTION = 'rule-double trace pt-6';

// Tout est calculé au build (export statique) : la date sert à la mention « en attente de la publication » des lignes.
const LIGNES = lignesDuComparatif(EMBEDDED_OPCOS, new Date());
const VERIFICATIONS = LIGNES.flatMap((l) => (l.verifieLe ? [l.verifieLe] : [])).sort();
const PLUS_ANCIENNE = VERIFICATIONS[0] ?? '';
const PLUS_RECENTE = verificationLaPlusRecente(EMBEDDED_OPCOS);

/** Les branches regroupées par OPCO (ordre alphabétique), avec l'avis des branches sans page (enveloppe épuisée). */
const GROUPES_DE_BRANCHES = (() => {
  const branches = branchesPubliees(EMBEDDED_OPCOS);
  const avis = avisSansPage(EMBEDDED_OPCOS);
  const slugs = new Set([...branches, ...avis].map((b) => b.opco.slug));
  return trierParNom(EMBEDDED_OPCOS.filter((o) => slugs.has(o.slug))).map((opco) => ({
    opco,
    branches: branches.filter((b) => b.opco.slug === opco.slug),
    avis: avis.filter((a) => a.opco.slug === opco.slug).map((a) => a.variante),
  }));
})();

/** Ancre des branches d'un OPCO dans cette page : cible des cases « Selon branche » du comparatif. */
const ANCRES: Record<string, string> = Object.fromEntries(GROUPES_DE_BRANCHES.map((g) => [g.opco.slug, `#branches-${g.opco.slug}`]));

const ECHEANCES = echeancesPubliees(EMBEDDED_OPCOS);
const CHANGEMENTS = changementsAffiches(CHANGEMENTS_OPCO, EMBEDDED_OPCOS);

const GRAPHE = grapheDePage({
  chemin: PAGES.baremes.chemin,
  titre: PAGES.baremes.titre,
  description: PAGES.baremes.description,
  nomCourt: 'Barèmes des OPCO',
  modifieLe: PLUS_RECENTE || undefined,
  sujet: { '@id': `${adresseAbsolue(PAGES.baremes.chemin)}#donnees` },
  autres: [noeudJeuDeDonnees(PLUS_RECENTE)],
});

export default function BaremesOpcoPage() {
  return (
    <main>
      <DonneesStructurees graphe={GRAPHE} />

      {/* ================= EN-TÊTE ================= */}
      <header className="border-b border-filet/70">
        <div className="mx-auto max-w-6xl px-4 pt-6 pb-12 sm:px-6 md:pt-8 md:pb-16">
          <div className="mb-8">
            <FilDAriane page="Barèmes des OPCO" />
          </div>
          <p className="surtitre apparition">Référentiel · barèmes {ANNEE_DU_REFERENTIEL}</p>
          <h1 className="apparition mt-5 max-w-4xl text-affiche font-bold text-texte" style={delai(60)}>
            Barèmes des <span className="mark">OPCO</span> {ANNEE_DU_REFERENTIEL}
          </h1>
          <p className="apparition mt-6 max-w-2xl text-chapeau text-texte-doux" style={delai(140)}>
            Les plafonds que les {LIGNES.length}&nbsp;OPCO publient pour le plan de développement des compétences, côte
            à côte&nbsp;: coût horaire, budget annuel, salaires, frais annexes et délai de validation. Chaque montant
            renvoie à sa source officielle.
          </p>
          <p className="apparition mt-4 max-w-2xl text-base leading-relaxed text-texte-doux" style={delai(200)}>
            Barèmes vérifiés OPCO par OPCO entre le <time dateTime={PLUS_ANCIENNE}>{dateFr(PLUS_ANCIENNE)}</time> et
            le <time dateTime={PLUS_RECENTE}>{dateFr(PLUS_RECENTE)}</time>. Ce sont des plafonds hors taxes&nbsp;:
            l&apos;OPCO décide de la prise en charge de chaque demande, dans la limite de ses fonds.
          </p>
          <div className="apparition mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center print:hidden" style={delai(260)}>
            <Button href="/simulateur/" size="lg" fleche pleineLargeur="mobile">
              Estimer mon financement
            </Button>
            <Button href="#telecharger" variant="ghost" size="lg" icone="document">
              Données ouvertes en CSV
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-16 px-4 py-10 sm:px-6 lg:py-14">
        {/* ================= COMPARATIF ================= */}
        <section id="comparatif" aria-labelledby="titre-comparatif" className={SECTION}>
          <TitreDeSection
            id="titre-comparatif"
            titre={`Le comparatif des ${LIGNES.length} OPCO`}
            chapeau="Le barème général de chaque OPCO, sur une ligne. Quand chaque branche fixe ses propres montants, la case renvoie aux barèmes par branche, plus bas."
          />
          <dl className="mt-6 grid max-w-4xl gap-x-8 gap-y-2 text-sm leading-relaxed text-texte-doux sm:grid-cols-2">
            <div className="flex items-baseline gap-2.5">
              <dt className="shrink-0">
                <ConfidenceBadge confidence="exact" />
              </dt>
              <dd>montant publié tel quel par l&apos;OPCO.</dd>
            </div>
            <div className="flex items-baseline gap-2.5">
              <dt className="shrink-0">
                <ConfidenceBadge confidence="estimated" />
              </dt>
              <dd>montant reconstitué à partir de documents officiels partiels.</dd>
            </div>
            <div className="flex items-baseline gap-2.5">
              <dt className="shrink-0 font-semibold text-texte">non publié</dt>
              <dd>l&apos;OPCO ne communique pas de montant national pour ce poste.</dd>
            </div>
            <div className="flex items-baseline gap-2.5">
              <dt className="shrink-0 font-semibold text-texte">sans montant fixe</dt>
              <dd>pas de montant unique (frais réels, forfait conditionnel ou pas de prise en charge)&nbsp;: la règle est sur la fiche de l&apos;OPCO.</dd>
            </div>
          </dl>
          <div className="mt-6">
            <TableauComparatif
              lignes={LIGNES}
              legende={`Barèmes ${ANNEE_DU_REFERENTIEL} du plan de développement des compétences, une ligne par OPCO`}
              ancres={ANCRES}
            />
          </div>
        </section>

        {/* ================= BRANCHES ================= */}
        <section id="branches" aria-labelledby="titre-branches" className={SECTION}>
          <TitreDeSection
            id="titre-branches"
            titre="Barèmes par branche"
            chapeau="Chez plusieurs OPCO, chaque branche professionnelle fixe ses montants. Chaque page de branche donne son barème, ses conventions collectives (IDCC) et ses sources."
          />
          <div className="mt-6 divide-y divide-filet border-y border-filet">
            {GROUPES_DE_BRANCHES.map(({ opco, branches, avis }) => (
              <div
                key={opco.slug}
                id={`branches-${opco.slug}`}
                className="grid gap-3 py-6 md:grid-cols-[13rem_minmax(0,1fr)] md:gap-8"
              >
                <div>
                  <h3 className="text-2xl leading-tight font-bold text-texte">{opco.name}</h3>
                  <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm print:hidden">
                    <Link href={`/opco/${opco.slug}/`} className="lien inline-flex min-h-11 items-center md:min-h-6">
                      Fiche {de(opco.name)}
                    </Link>
                    <Link href={adresseDuSimulateur({ opco: opco.slug })} className="lien inline-flex min-h-11 items-center md:min-h-6">
                      Simuler avec {opco.name}
                    </Link>
                  </p>
                </div>
                <div className="min-w-0 space-y-4">
                  {branches.length > 0 && (
                    <ul className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
                      {branches.map((b) => (
                        <li key={b.chemin} className="min-w-0 text-sm leading-snug">
                          <Link href={b.chemin} className="lien text-base">
                            {texteFr(b.variante.branche_nom)}
                          </Link>
                          <div className="mt-0.5 font-mono text-xs text-texte-discret [overflow-wrap:anywhere]">
                            <ListeIdcc codes={b.variante.idcc} />
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                  {avis.map((v) => {
                    const verifie = dateDeLaNote(v.note);
                    return (
                      <Callout key={v.id} tone="avertissement" titre={texteFr(v.branche_nom)}>
                        <div className="mt-1 font-mono text-xs [overflow-wrap:anywhere]">
                          <ListeIdcc codes={v.idcc} />
                        </div>
                        {v.note && (
                          <p className="mt-2 [overflow-wrap:anywhere]">
                            <TexteDonnees texte={premierePhrase(v.note)} />
                          </p>
                        )}
                        <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                          <SourceBadge url={v.source_url} />
                          {verifie && <span className="font-mono">vérifié le {dateFr(verifie)}</span>}
                        </p>
                      </Callout>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ================= ÉCHÉANCES ================= */}
        {ECHEANCES.length > 0 && (
          <section id="echeances" aria-labelledby="titre-echeances" className={SECTION}>
            <TitreDeSection
              id="titre-echeances"
              titre="Échéances publiées par les OPCO"
              chapeau={typo(
                "Les dates limites que les OPCO annoncent eux-mêmes, citées mot pour mot : aucune n'est estimée par nous. Elles peuvent changer à tout moment, vérifiez la source avant de déposer une demande.",
              )}
            />
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {ECHEANCES.map(({ opco, alertes }) => (
                <div key={opco.slug} className="revele min-w-0 rounded-carte border border-rouge/25 bg-rouge-soft p-5 break-words sm:p-6">
                  <h3 className="text-xl leading-tight font-bold text-texte">{opco.name}</h3>
                  <ul className="mt-4 space-y-4">
                    {alertes.map((a, i) => (
                      <ElementAlerte key={`${a.branche}-${i}`} alerte={a} />
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ================= CE QUI A CHANGÉ ================= */}
        {CHANGEMENTS.length > 0 && (
          <section id="changements" aria-labelledby="titre-changements" className={SECTION}>
            <TitreDeSection
              id="titre-changements"
              titre="Ce qui a changé"
              chapeau="Les changements de barème décidés par les OPCO, à la date d'effet qu'ils publient. Nos propres corrections de données n'y figurent pas."
            />
            <ol className="mt-6 divide-y divide-filet border-y border-filet">
              {CHANGEMENTS.map((c, i) => (
                <li key={`${c.dateEffet}-${c.opco.slug}-${i}`} className="grid gap-2 py-5 md:grid-cols-[13rem_minmax(0,1fr)] md:gap-8">
                  <p className="font-mono text-sm text-texte-discret">
                    en vigueur le <time dateTime={c.dateEffet}>{dateFr(c.dateEffet)}</time>
                  </p>
                  <div className="min-w-0">
                    <h3 className="text-xl leading-snug font-bold text-texte">
                      <Link href={`/opco/${c.opco.slug}/`} className="lien">
                        {c.opco.nom}
                      </Link>
                      {c.branche && (
                        <>
                          ,{' '}
                          {c.branche.chemin ? (
                            <Link href={c.branche.chemin} className="lien">
                              {texteFr(c.branche.nom)}
                            </Link>
                          ) : (
                            texteFr(c.branche.nom)
                          )}
                        </>
                      )}
                    </h3>
                    <p className="mt-1 text-sm font-semibold text-texte">{c.champ}</p>
                    <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm leading-relaxed sm:grid-cols-[5rem_minmax(0,1fr)]">
                      <dt className="text-texte-discret">Avant</dt>
                      <dd className="text-texte-doux">
                        <TexteDonnees texte={c.avant} />
                      </dd>
                      <dt className="text-texte-discret">Après</dt>
                      <dd className="font-medium text-texte">
                        <TexteDonnees texte={c.apres} />
                      </dd>
                    </dl>
                    <blockquote cite={c.source} className="mt-3 border-l-2 border-filet-fort pl-4 text-sm leading-relaxed text-texte-doux">
                      {c.extrait}
                    </blockquote>
                    <p className="mt-3">
                      <SourceBadge url={c.source} />
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* ================= TÉLÉCHARGER ================= */}
        <section id="telecharger" aria-labelledby="titre-telecharger" className={SECTION}>
          <TitreDeSection
            id="titre-telecharger"
            titre="Télécharger les données"
            chapeau={typo(
              "Le comparatif en CSV : une ligne par OPCO, puis une par branche, avec les sept colonnes du tableau, l'année du barème, l'adresse de la source et la date de vérification. Séparateur point-virgule, encodage UTF-8, lisible dans Excel.",
            )}
          />
          <div className="mt-6 space-y-3">
            {/* Lien simple, pas `next/link` : un fichier se télécharge, il ne se précharge pas comme une page. */}
            <a
              href={CSV}
              download
              className="souleve inline-flex min-h-[3.25rem] items-center gap-2.5 rounded-[3px] bg-prusse px-6 text-[1.0625rem] font-semibold text-white transition-[background-color,border-color,color,translate,scale,box-shadow] duration-150 ease-out hover:bg-prusse-fonce"
            >
              <Icon name="document" className="size-[1.15em] shrink-0" />
              Télécharger baremes-opco.csv
            </a>
            <p className="max-w-2xl text-sm leading-relaxed text-texte-doux">
              <a href={LICENCE_OUVERTE} target="_blank" rel="noopener noreferrer" className="lien">
                Licence Ouverte 2.0
                <span className="sr-only"> (nouvel onglet)</span>
              </a>{' '}
              (Etalab). Citez&nbsp;: financementopco.fr, barèmes vérifiés le {dateFr(PLUS_RECENTE)}. Les extraits cités
              restent ceux des OPCO&nbsp;: la colonne source_url donne leur page.
            </p>
          </div>
        </section>

        {/* ================= ALLER PLUS LOIN ================= */}
        <section id="aller-plus-loin" aria-labelledby="titre-aller-plus-loin" className={SECTION}>
          <TitreDeSection id="titre-aller-plus-loin" titre="Aller plus loin" />
          <ul className="mt-6 grid divide-y divide-filet border-y border-filet md:grid-cols-3 md:divide-x md:divide-y-0">
            {[
              { href: '/simulateur/', titre: 'Estimer mon financement', texte: 'Le simulateur applique le barème de votre OPCO et de votre branche à votre formation.' },
              { href: '/opco/', titre: 'Les fiches des 11 OPCO', texte: "Le barème poste par poste, les précisions, les dispositifs complémentaires et l'alternance." },
              { href: '/quel-est-mon-opco/', titre: typo('Quel est mon OPCO ?'), texte: 'Le retrouver avec la convention collective (IDCC) de votre entreprise.' },
            ].map((l) => (
              <li key={l.href} className="py-5 md:px-6 md:first:pl-0 md:last:pr-0">
                <Link href={l.href} className="lien text-lg">
                  {l.titre}
                </Link>
                <p className="mt-1 text-sm leading-relaxed text-texte-doux">{l.texte}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
