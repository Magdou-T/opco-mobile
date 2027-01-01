import type { Metadata } from 'next';
import Link from 'next/link';
import { EMBEDDED_OPCOS } from '@opco/core';
import { DonneesStructurees } from '@/components/site/DonneesStructurees';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Etiquette } from '@/components/ui/Etiquette';
import { Icon } from '@/components/ui/Icon';
import { extrait } from '@/lib/extrait';
import { trierParNom } from '@/lib/fiche';
import { adresseAbsolue, grapheDePage } from '@/lib/donnees-structurees';
import { dateFr, typo, verificationLaPlusRecente } from '@/lib/format';
import { LIBELLE_DES_ANNEES } from '@/lib/baremes';
import { PAGES, metadonnees } from '@/lib/metadonnees';

export const metadata: Metadata = metadonnees(PAGES.opco);

/** Ligne de secteurs d'une carte : extrait de 110 caractères au plus (`lib/extrait.ts`), typographie française. */
const secteurs = (texte: string): string => typo(extrait(texte, 110));

/** Les OPCO dans l'ordre alphabétique (article élidé ignoré : L'Opcommerce se range à O). */
const OPCOS = trierParNom(EMBEDDED_OPCOS);

/** Le répertoire : une page de collection et la liste ordonnée des 11 fiches. */
const GRAPHE = grapheDePage({
  chemin: PAGES.opco.chemin,
  titre: PAGES.opco.titre,
  description: PAGES.opco.description,
  type: 'CollectionPage',
  nomCourt: 'Les 11 OPCO',
  modifieLe: verificationLaPlusRecente(EMBEDDED_OPCOS) || undefined,
  autres: [
    {
      '@type': 'ItemList',
      '@id': `${adresseAbsolue(PAGES.opco.chemin)}#liste`,
      name: 'Les 11 opérateurs de compétences (OPCO)',
      numberOfItems: OPCOS.length,
      itemListElement: OPCOS.map((o, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: o.name,
        url: adresseAbsolue(`/opco/${o.slug}/`),
      })),
    },
  ],
});

export default function OpcoIndexPage() {
  return (
    <main>
      <DonneesStructurees graphe={GRAPHE} />
      <header className="border-b border-filet/70">
        <div className="mx-auto max-w-6xl px-4 pt-10 pb-12 sm:px-6 md:pt-14 md:pb-16">
          <p className="surtitre apparition">Le répertoire · critères {LIBELLE_DES_ANNEES}</p>
          <h1 className="apparition mt-5 max-w-4xl text-affiche font-bold text-texte [--delai:60ms]">
            Les {OPCOS.length} <span className="mark">opérateurs</span> de compétences
          </h1>
          <p className="apparition mt-5 max-w-2xl text-chapeau text-texte-doux [--delai:140ms]">
            En règle générale, une entreprise relève d&apos;un seul OPCO, celui de sa convention collective (code IDCC). Chaque fiche
            rassemble les barèmes publiés, leur source officielle et les dispositifs complémentaires&nbsp;: certains
            s&apos;ajoutent à votre budget, d&apos;autres ont leur propre enveloppe ou remplacent le plan de développement
            des compétences.
          </p>
          <div className="mt-8">
            <Button href="/simulateur/" size="lg" fleche pleineLargeur="mobile">
              Estimer mon financement
            </Button>
          </div>
        </div>
      </header>

      <section aria-labelledby="titre-fiches" className="bg-lin-soft">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 md:py-16">
          {/* Graisse 700 même masqué : Montserrat n'est chargée qu'en 600 et 700. */}
          <h2 id="titre-fiches" className="sr-only font-bold">
            Fiches des {OPCOS.length} OPCO, par ordre alphabétique
          </h2>
          {/* La liste ne compte que les OPCO ; `contents` range ses cartes dans la grille, à côté de la tuile qui la
              suit (12 cases : 2, 3 ou 4 colonnes pleines). */}
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
            <ul role="list" className="contents">
              {OPCOS.map((o) => (
                <Card as="li" key={o.slug} interactive padding="none" className="revele group flex min-w-0 flex-col">
                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="pr-8 text-lg leading-snug font-bold tracking-[-0.01em] text-texte">
                      <Link href={`/opco/${o.slug}/`} className="lien-etendu">
                        {o.name}
                      </Link>
                    </h3>
                    {o.nom_complet && <p className="mt-1 text-sm leading-snug font-medium text-texte-doux">{typo(o.nom_complet)}</p>}
                    <p className="mt-3 text-sm leading-relaxed text-texte-discret">{secteurs(o.secteurs)}</p>
                    <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-2 pt-5">
                      {o.derniere_verification && (
                        <Etiquette tone="turquoise">Vérifié le {dateFr(o.derniere_verification)}</Etiquette>
                      )}
                      <span aria-hidden="true" className="inline-flex items-center gap-1.5 text-sm font-semibold text-orange-deep">
                        Voir la fiche
                        <Icon name="fleche" className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </div>
                </Card>
              ))}
            </ul>
            <Card tone="teintee" interactive padding="none" className="revele group flex flex-col">
              <div className="flex flex-1 flex-col p-5">
                <p className="pr-8 font-display text-lg leading-snug font-bold tracking-[-0.01em] text-texte">
                  <Link href="/simulateur/" className="lien-etendu">
                    Vous ne connaissez pas votre OPCO
                  </Link>
                </p>
                <p className="mt-2 text-sm leading-relaxed text-texte-doux">
                  Le simulateur l&apos;identifie à partir du nom ou du SIREN de votre entreprise, via la base officielle
                  des conventions collectives.
                </p>
                <span aria-hidden="true" className="mt-auto inline-flex items-center gap-1.5 pt-5 text-sm font-semibold text-orange-deep">
                  Identifier mon OPCO
                  <Icon name="fleche" className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </span>
              </div>
            </Card>
          </div>
        </div>
      </section>
    </main>
  );
}
