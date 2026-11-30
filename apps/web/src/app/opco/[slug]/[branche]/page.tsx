// Page d'une branche (/opco/<slug>/<branche>/) : son barème poste par poste (source, date, fiabilité), la note entière de
// l'OPCO, ses alertes et les échéances de toutes les branches, un exemple de calcul tiré du moteur du simulateur.
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { EMBEDDED_OPCOS } from '@opco/core';
import { LegendeBareme } from '@/components/opco/Bareme';
import { BaremeDeLaBranche, lignesDeLaBranche } from '@/components/opco/Branche';
import { ListeIdcc } from '@/components/opco/ListeIdcc';
import { OuvertureDesDetails } from '@/components/opco/OuvertureDesDetails';
import { TexteDonnees } from '@/components/opco/TexteDonnees';
import { DonneesStructurees } from '@/components/site/DonneesStructurees';
import { FilDAriane } from '@/components/site/FilDAriane';
import { TitreDeSection } from '@/components/site/TitreDeSection';
import { ElementAlerte } from '@/components/ui/AlertesOpco';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { ConfidenceBadge } from '@/components/ui/ConfidenceBadge';
import { Etiquette } from '@/components/ui/Etiquette';
import { SourceBadge } from '@/components/ui/SourceBadge';
import { adresseDuSimulateur } from '@/lib/adresse-simulateur';
import { delai } from '@/lib/apparition';
import { alertesDeLaPageDeBranche, anneeDuBareme, branchesPubliees, dateDeLaNote, dateDeLaValeur, exempleDeCalcul } from '@/lib/baremes';
import type { BranchePubliee } from '@/lib/baremes';
import { grapheDePage } from '@/lib/donnees-structurees';
import type { Etape } from '@/lib/donnees-structurees';
import { ABREVIATIONS_PAR_OPCO, resumeDesAlertes } from '@/lib/fiche';
import type { PostesBareme } from '@/lib/fiche';
import { dateFr, de, formatEuro, texteFr, typo } from '@/lib/format';
import { descriptionDeBranche, metadonnees } from '@/lib/metadonnees';

// Export statique : les 36 pages sont produites au build, aucune autre adresse n'existe.
export const dynamicParams = false;

const BRANCHES = branchesPubliees(EMBEDDED_OPCOS);

export function generateStaticParams() {
  return BRANCHES.map((b) => ({ slug: b.opco.slug, branche: b.variante.id }));
}

type Parametres = { params: Promise<{ slug: string; branche: string }> };

async function brancheDeLAdresse(params: Parametres['params']): Promise<BranchePubliee | undefined> {
  const { slug, branche } = await params;
  return BRANCHES.find((b) => b.opco.slug === slug && b.variante.id === branche);
}

export async function generateMetadata({ params }: Parametres): Promise<Metadata> {
  const b = await brancheDeLAdresse(params);
  return b ? metadonnees(descriptionDeBranche(b)) : {};
}

/** Classes d'une section : filet encre tracé au-dessus du titre, comme les fiches et les guides. */
const SECTION = 'rule-double trace pt-6';

export default async function PageDeBranche({ params }: Parametres) {
  const b = await brancheDeLAdresse(params);
  if (!b) notFound();
  const { opco, variante } = b;

  const annee = anneeDuBareme(opco.slug);
  const sigles = ABREVIATIONS_PAR_OPCO[opco.slug];
  const verifieLe = dateDeLaNote(variante.note) ?? opco.derniere_verification ?? null;
  const lignes = lignesDeLaBranche(opco, variante);
  // Date de chaque poste : celle de sa note, sinon celle de la branche, sinon celle de l'OPCO.
  const postes: PostesBareme = variante;
  const dates = Object.fromEntries(
    lignes.map((l) => [l.cle, dateDeLaValeur(postes[l.cle], { derniere_verification: verifieLe ?? undefined })]),
  );
  const alertes = alertesDeLaPageDeBranche(b);
  const exemple = exempleDeCalcul(b);
  const simulateur = adresseDuSimulateur({ opco: opco.slug, branche: variante.id });
  const fiche = `/opco/${opco.slug}/`;
  const intermediaires: Etape[] = [
    { nom: 'Les 11 OPCO', chemin: '/opco/' },
    { nom: opco.name, chemin: fiche },
  ];
  const page = descriptionDeBranche(b);
  const graphe = grapheDePage({
    chemin: page.chemin,
    titre: page.titre,
    description: page.description,
    nomCourt: variante.branche_nom,
    intermediaires,
    modifieLe: verifieLe ?? undefined,
  });

  return (
    <main>
      <DonneesStructurees graphe={graphe} />
      <OuvertureDesDetails />

      {/* ================= EN-TÊTE ================= */}
      <header className="border-b border-filet/70">
        <div className="mx-auto max-w-6xl px-4 pt-6 pb-10 sm:px-6 md:pt-8 md:pb-14">
          <FilDAriane page={texteFr(variante.branche_nom)} intermediaires={intermediaires} />

          <p className="surtitre apparition mt-8">
            Barème de branche · {opco.name} {annee}
          </p>
          <h1 className="apparition mt-4 max-w-4xl text-titre font-bold break-words text-texte" style={delai(60)}>
            {typo(texteFr(b.titre))}
          </h1>
          <div className="apparition mt-4 max-w-3xl font-mono text-sm text-texte-doux" style={delai(100)}>
            <ListeIdcc codes={variante.idcc} />
          </div>
          <p className="apparition mt-5 max-w-2xl text-chapeau text-texte-doux" style={delai(140)}>
            Les montants publiés pour cette branche en {annee}, poste par poste, avec leur source et leur date de
            vérification. Ce sont des plafonds hors taxes&nbsp;: l&apos;OPCO décide de chaque prise en charge, dans la
            limite de ses fonds.
          </p>
          <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2">
            <ConfidenceBadge confidence={variante.confidence} />
            {verifieLe && (
              <Etiquette tone="turquoise">
                Vérifié le <time dateTime={verifieLe}>{dateFr(verifieLe)}</time>
              </Etiquette>
            )}
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap print:hidden">
            <Button href={simulateur} size="lg" fleche pleineLargeur="mobile">
              Calculer pour mon entreprise
            </Button>
            <Button href={fiche} variant="secondary" size="lg" pleineLargeur="mobile">
              Fiche {de(opco.name)}
            </Button>
          </div>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-texte-discret print:hidden">
            Le simulateur s&apos;ouvre avec cet OPCO et cette branche déjà choisis&nbsp;: il reste à décrire votre
            formation.
          </p>
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-16 px-4 py-10 sm:px-6 lg:py-14">
        {/* Alertes publiées par l'OPCO : signalées d'emblée, détaillées plus bas */}
        {alertes.length > 0 && (
          <Callout
            tone="alerte"
            titre={alertes.length > 1 ? `${alertes.length} alertes publiées par ${opco.name}` : `Une alerte publiée par ${opco.name}`}
          >
            <ul className="mt-2 flex flex-wrap gap-2">
              {resumeDesAlertes(alertes).map((t) => (
                <li
                  key={t.type}
                  className="rounded-[2px] border border-rouge bg-white px-2.5 text-xs leading-6 font-semibold text-rouge"
                >
                  {t.libelle}
                  {t.nombre > 1 && <> ({t.nombre})</>}
                </li>
              ))}
            </ul>
            <p className="mt-3">
              <a href="#alertes" className="lien">
                Lire les alertes et leurs sources
              </a>
            </p>
          </Callout>
        )}

        {/* ================= BARÈME ================= */}
        <section id="bareme" aria-labelledby="titre-bareme" className={SECTION}>
          <TitreDeSection
            id="titre-bareme"
            titre="Le barème de la branche"
            chapeau="Chaque montant porte son niveau de fiabilité, sa source officielle et sa date de vérification."
          />
          <div className="mt-6 space-y-5">
            <LegendeBareme lignes={lignes} />
            <BaremeDeLaBranche opco={opco} variante={variante} sigles={sigles} dates={dates} />
          </div>
        </section>

        {/* ================= PRÉCISIONS ================= */}
        {variante.note && (
          <section id="precisions" aria-labelledby="titre-precisions" className={SECTION}>
            <TitreDeSection id="titre-precisions" titre="Précisions et source" />
            <div className="mt-6 max-w-3xl space-y-4">
              <p className="text-base leading-relaxed text-texte-doux [overflow-wrap:anywhere]">
                <TexteDonnees texte={variante.note} sigles={sigles} />
              </p>
              <p className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-texte-discret">
                <SourceBadge url={variante.source_url} label="Source de la branche" />
                {verifieLe && (
                  <span className="font-mono text-xs">
                    vérifié le <time dateTime={verifieLe}>{dateFr(verifieLe)}</time>
                  </span>
                )}
              </p>
            </div>
          </section>
        )}

        {/* ================= ALERTES ET ÉCHÉANCES ================= */}
        {alertes.length > 0 && (
          <section id="alertes" aria-labelledby="titre-alertes" className={SECTION}>
            <TitreDeSection
              id="titre-alertes"
              titre="Alertes et échéances"
              chapeau={typo(
                "Ce que l'OPCO publie pour cette branche, et les échéances qui valent pour toutes ses branches, cités mot pour mot. Vérifiez la source avant de déposer une demande.",
              )}
            />
            <div className="mt-6 max-w-3xl rounded-carte border border-rouge/25 bg-rouge-soft p-5 break-words sm:p-6">
              <ul className="space-y-4">
                {alertes.map((a, i) => (
                  <ElementAlerte key={`${a.type}-${a.branche}-${i}`} alerte={a} />
                ))}
              </ul>
            </div>
          </section>
        )}

        {/* ================= EXEMPLE ================= */}
        <section id="exemple" aria-labelledby="titre-exemple" className={SECTION}>
          <TitreDeSection id="titre-exemple" titre="Exemple de calcul" />
          {exemple ? (
            <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,28rem)_minmax(0,1fr)] lg:items-start lg:gap-12">
              {/* Feuille statique (pas de scène animée) : le seul montant surligné de la page est la prise en charge. */}
              <div className="feuille p-5 sm:p-8">
                <p className="font-mono text-xs tracking-[0.06em] text-ardoise uppercase">Plan de financement</p>
                <p className="mt-3 border-b border-encre pb-3 font-display text-xl leading-snug text-texte">
                  Exemple&nbsp;: {exemple.hypotheses}
                </p>
                <dl className="mt-5 space-y-3 text-[0.9375rem]">
                  <div className="ligne-montant">
                    <dt className="text-texte-doux">Coût de la formation HT</dt>
                    <span aria-hidden="true" className="pointilles" />
                    <dd className="amount text-texte">{formatEuro(exemple.coutHT)}</dd>
                  </div>
                  <div className="ligne-montant">
                    <dt className="text-texte-doux">Coût horaire</dt>
                    <span aria-hidden="true" className="pointilles" />
                    <dd className="amount text-texte">{formatEuro(exemple.coutHT / exemple.heures)}&nbsp;HT/h</dd>
                  </div>
                </dl>
                <dl className="mt-5 space-y-3 border-t border-encre pt-4 text-[0.9375rem]">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <dt className="font-semibold text-texte">Prise en charge OPCO</dt>
                    <dd className="montant-cle text-2xl text-texte">{formatEuro(exemple.finance)}</dd>
                  </div>
                  <div className="ligne-montant">
                    <dt className="text-texte-doux">Reste à charge</dt>
                    <span aria-hidden="true" className="pointilles" />
                    <dd className="amount text-texte">{formatEuro(exemple.reste)}</dd>
                  </div>
                </dl>
              </div>
              <div className="max-w-xl space-y-4 text-base leading-relaxed text-texte-doux">
                <p>
                  Ces montants viennent du barème affiché plus haut, appliqué par le calcul du simulateur&nbsp;: le coût
                  horaire de l&apos;exemple est le plafond qui s&apos;applique, dans cette branche, à une entreprise de
                  moins de 11&nbsp;salariés.
                </p>
                <p>
                  Ils ne couvrent que les coûts pédagogiques. Quand la branche prend en charge les salaires ou les frais
                  annexes, ils s&apos;ajoutent. Votre montant dépend de la taille de l&apos;entreprise, de la durée, du
                  coût et du type de formation&nbsp;; l&apos;OPCO décide de chaque prise en charge.
                </p>
                <div className="pt-2 print:hidden">
                  <Button href={simulateur} fleche pleineLargeur="mobile">
                    Calculer pour mon entreprise
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-6 max-w-2xl space-y-4 text-base leading-relaxed text-texte-doux">
              <p>
                Pas d&apos;exemple chiffré&nbsp;: le barème publié pour cette branche ne donne pas de plafond horaire
                en euros qui permette de chiffrer une formation type. Le simulateur applique ce barème à votre
                formation et dit ce qui reste à confirmer auprès de l&apos;OPCO.
              </p>
              <div className="print:hidden">
                <Button href={simulateur} fleche pleineLargeur="mobile">
                  Calculer pour mon entreprise
                </Button>
              </div>
            </div>
          )}
        </section>

        {/* ================= ALLER PLUS LOIN ================= */}
        <section id="aller-plus-loin" aria-labelledby="titre-aller-plus-loin" className={SECTION}>
          <TitreDeSection id="titre-aller-plus-loin" titre="Aller plus loin" />
          <ul className="mt-6 grid divide-y divide-filet border-y border-filet md:grid-cols-2 md:divide-x md:divide-y-0">
            {[
              {
                href: fiche,
                titre: `La fiche ${de(opco.name)}`,
                texte: 'Le barème général, les autres branches, les financements complémentaires et le contact.',
              },
              {
                href: '/baremes-opco/',
                titre: 'Les barèmes des 11 OPCO',
                texte: 'Le comparatif des barèmes, les branches de chaque OPCO et les données en CSV.',
              },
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
