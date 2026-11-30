import Link from 'next/link';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { EMBEDDED_AIDES, EMBEDDED_OPCOS } from '@opco/core';
import type { Financeur } from '@opco/core';
import { delai } from '@/lib/apparition';
import { lignesDuComparatif } from '@/lib/baremes';
import type { CaseComparatif } from '@/lib/baremes';
import { CONTACT_EMAIL } from '@/lib/contact';
import { DOMAINES_DE_FORMATION } from '@/lib/domaines';
import { grapheDePage } from '@/lib/donnees-structurees';
import type { QuestionReponse } from '@/lib/donnees-structurees';
import { extrait } from '@/lib/extrait';
import { trierParNom } from '@/lib/fiche';
import { dateFr, typo } from '@/lib/format';
import { PAGES, metadonnees } from '@/lib/metadonnees';
import { SFG_DEVELOPPEMENT } from '@/lib/sites-lies';
import { BandeAppel } from '@/components/site/BandeAppel';
import { DonneesStructurees } from '@/components/site/DonneesStructurees';
import { QuestionsFrequentes } from '@/components/site/QuestionsFrequentes';
import { VignetteEtape } from '@/components/site/VignettesEtapes';
import { Button } from '@/components/ui/Button';
import { ConfidenceBadge } from '@/components/ui/ConfidenceBadge';
import { Etiquette } from '@/components/ui/Etiquette';
import { Icon } from '@/components/ui/Icon';

export const metadata: Metadata = metadonnees(PAGES.accueil);

/* ============================================================
   Accueil (charte financementopco, maquette reference/accueil.html du kit d'identité) : hero avec un plan de
   financement d'exemple sur une feuille, puis des sections numérotées en DM Mono dans une colonne de repères, des
   filets et des tableaux plutôt que des cartes. Données lues dans le catalogue au build (composant serveur).

   Mouvement (globals.css, section « Mouvement » ; DESIGN.md, section 7) : le plan d'exemple se remplit ligne à ligne,
   les titres et les listes paraissent quand ils entrent à l'écran (`.revele`, `.cascade`), les trois étapes de la
   méthode jouent chacune une courte scène. Sans JavaScript ou en mouvement réduit, tout s'affiche d'emblée.
   ============================================================ */

const AIDES_ACTIVES = EMBEDDED_AIDES.filter((a) => a.statut !== 'suspendu');

const NB_REGIONS = new Set(
  AIDES_ACTIVES.filter((a) => a.financeur === 'region').flatMap((a) => a.criteres.regions ?? []),
).size;

const FONDS_NON_SALARIES = [
  ...new Set(AIDES_ACTIVES.filter((a) => a.financeur === 'faf').map((a) => a.financeur_nom)),
].join(', ');

/** Une famille de financeurs ne s'affiche que si le catalogue contient au moins une aide de cette famille. */
const TOUTES_LES_FAMILLES: { financeurs: Financeur[]; titre: string; texte: string }[] = [
  {
    financeurs: ['opco'],
    titre: 'Votre OPCO',
    texte: 'Plan de développement des compétences, alternance, période de reconversion.',
  },
  {
    financeurs: ['region'],
    titre: 'Votre Région',
    texte: `Aides à la formation et à la rémunération des stagiaires, dans les ${NB_REGIONS} régions.`,
  },
  {
    financeurs: ['etat', 'france_travail'],
    titre: "L'État et France Travail",
    texte: "Aides à l'embauche en alternance, préparation opérationnelle à l'emploi, aide individuelle à la formation.",
  },
  {
    financeurs: ['cpf'],
    titre: 'Le compte personnel de formation',
    texte:
      "Droits du salarié, abondement de l'employeur, validation des acquis de l'expérience (VAE) et bilan de compétences.",
  },
  {
    financeurs: ['transitions_pro'],
    titre: 'Transitions Pro',
    texte: "Projet de transition professionnelle : la reconversion à l'initiative du salarié, rémunération maintenue.",
  },
  {
    financeurs: ['agefiph'],
    titre: "L'Agefiph",
    texte: "Aides liées au handicap : embauche en alternance, adaptation de la formation, parcours vers l'emploi.",
  },
  {
    financeurs: ['europe'],
    titre: "L'Union européenne",
    texte: 'Cofinancements du Fonds social européen plus (FSE+) et mobilité Erasmus+ des apprentis et des alternants.',
  },
  {
    financeurs: ['faf'],
    titre: 'Les fonds des non-salariés',
    texte: `${FONDS_NON_SALARIES} : la formation des dirigeants non salariés.`,
  },
];

const FAMILLES = TOUTES_LES_FAMILLES.filter((f) => AIDES_ACTIVES.some((a) => f.financeurs.includes(a.financeur)));

const ETAPES = [
  {
    titre: "Identifiez l'entreprise",
    texte:
      'Saisissez son nom ou son SIREN. Le simulateur retrouve sa convention collective dans la base officielle et en déduit son OPCO.',
  },
  {
    titre: 'Décrivez la formation',
    texte: "Durée et coût de la formation, situation du salarié, frais de transport, d'hébergement et de repas.",
  },
  {
    titre: 'Lisez votre plan',
    texte:
      "Coût, financé, reste à charge : les financements s'empilent jusqu'au coût de la formation, chacun avec sa source. Le plan s'imprime pour accompagner votre demande.",
  },
];

/** Départ de la scène de chaque étape quand elles sont côte à côte : la deuxième attend la première, la troisième la deuxième. */
const DEPARTS = ['', 'md:[--depart:1200ms]', 'md:[--depart:2400ms]'];

const FIABILITE = [
  {
    confidence: 'exact' as const,
    texte: 'Le montant figure tel quel sur le site officiel du financeur : nous affichons la valeur et le lien vers la page source.',
  },
  {
    confidence: 'estimated' as const,
    texte:
      "Le montant est reconstitué à partir de documents officiels partiels. L'ordre de grandeur est fiable, le montant exact peut varier.",
  },
  {
    confidence: 'depends_on_branche' as const,
    texte:
      "Le financeur ne publie pas de barème unique : le montant dépend de votre branche ou de votre dossier. Nous le disons plutôt que d'inventer un chiffre.",
  },
];

/** Une entrée par public : chacun trouve en un clic la page qui part de sa situation. */
const PROFILS = [
  {
    href: '/employeurs/',
    titre: 'Vous êtes employeur',
    texte: "Former vos salariés, recruter en alternance, vos obligations : ce que finance l'OPCO selon votre taille.",
  },
  {
    href: '/salaries/',
    titre: 'Vous êtes salarié',
    texte: 'Plan de formation, CPF, reconversion, VAE, bilan de compétences : les financements à votre portée.',
  },
  {
    href: '/demandeurs-emploi/',
    titre: 'Vous cherchez un emploi',
    texte: 'CPF, aide de France Travail, formations de la Région, embauche avec formation préalable.',
  },
  {
    href: '/cpf/',
    titre: 'Vous utilisez votre CPF',
    texte: 'Vos droits, le reste à charge, les abondements et les pièges à éviter avant de valider un dossier.',
  },
];

/* Questions fréquentes de l'accueil : affichées telles quelles et reprises dans les données structurées. */
const QUESTIONS: QuestionReponse[] = [
  {
    question: "Qu'est-ce qu'un OPCO ?",
    reponse:
      "Un opérateur de compétences (OPCO) est un organisme agréé par l'État qui finance l'alternance, la reconversion des salariés et, pour les entreprises de moins de 50 salariés, le plan de développement des compétences. Il en existe 11, chacun pour un ensemble de branches professionnelles.",
  },
  {
    question: 'Comment savoir quel est mon OPCO ?',
    reponse:
      "Votre OPCO dépend de la convention collective appliquée par l'entreprise, identifiée par son code IDCC, souvent indiqué sur le bulletin de paie. Le simulateur le retrouve à partir du nom ou du SIREN de l'entreprise ; la page « Quel est mon OPCO ? » détaille la méthode.",
  },
  {
    question: 'Qui peut utiliser financementopco ?',
    reponse:
      "Les employeurs qui forment ou recrutent, les salariés qui préparent une formation ou une reconversion, les demandeurs d'emploi et les dirigeants non salariés. Le simulateur part de votre situation et recherche les financements qui s'y appliquent.",
  },
  {
    question: 'Les montants affichés sont-ils garantis ?',
    reponse:
      "Non. Ce sont des estimations établies à partir des critères publiés par chaque financeur, avec leur source et leur date de vérification. Seul le financeur (OPCO, Caisse des dépôts, France Travail, Région) décide de la prise en charge, après étude du dossier.",
  },
  {
    question: 'Une entreprise de 50 salariés ou plus peut-elle être financée par son OPCO ?',
    reponse:
      "Pas sur les fonds mutualisés du plan de développement des compétences, réservés aux entreprises de moins de 50 salariés. Restent l'alternance, la période de reconversion, les contributions conventionnelles de la branche, les versements volontaires et, selon l'OPCO, des actions collectives ou un cofinancement FSE+.",
  },
  {
    question: 'Le simulateur est-il gratuit ?',
    reponse:
      "Oui, sans inscription. Le calcul se fait dans votre navigateur : aucune réponse n'est conservée et le site ne dépose aucun cookie.",
  },
];

const GRAPHE = grapheDePage({
  chemin: PAGES.accueil.chemin,
  titre: PAGES.accueil.titre,
  description: PAGES.accueil.description,
  nomCourt: 'Accueil',
  questions: QUESTIONS,
});

/** Les OPCO dans l'ordre alphabétique (article élidé ignoré : L'Opcommerce se range à O). */
const OPCOS = trierParNom(EMBEDDED_OPCOS);

/**
 * Aperçu des barèmes : les quatre premiers OPCO, par ordre alphabétique, dont le coût horaire inter-entreprises est un
 * chiffre (ni « Selon branche » ni « sans montant fixe »). Mêmes cases que le tableau de /baremes-opco/ : l'accueil ne
 * dit rien que le référentiel ne dise.
 */
const APERCU_DES_BAREMES = lignesDuComparatif(EMBEDDED_OPCOS, new Date())
  .filter((l) => /\d/.test(l.cases.cout_horaire_inter.texte))
  .slice(0, 4);

/** Première lettre en capitale : les cases du comparatif commencent parfois par une minuscule (« sans montant fixe »). */
const capitale = (t: string): string => t.charAt(0).toLocaleUpperCase('fr') + t.slice(1);

/**
 * Une case de l'aperçu : son texte et, quand elle est connue, son étiquette de fiabilité (« Exact », « Estimé »), comme
 * dans le comparatif ; « Selon branche » n'est pas répété en étiquette.
 */
function CaseDeLApercu({ libelle, valeur }: { libelle: string; valeur: CaseComparatif }) {
  return (
    <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
      <span>
        <span className="text-texte-doux sm:hidden">{libelle}&nbsp;: </span>
        {capitale(valeur.texte)}
      </span>
      {valeur.confiance && valeur.confiance !== 'depends_on_branche' && <ConfidenceBadge confidence={valeur.confiance} />}
    </span>
  );
}

/** Branches couvertes par un OPCO : extrait de 96 caractères au plus (`lib/extrait.ts`), typographie française. */
const secteurs = (texte: string): string => typo(extrait(texte, 96));

/* ============================================================
   Mise en page commune : une colonne de repères (« 01 · Par profil », DM Mono) puis le contenu, séparés par un filet.
   ============================================================ */

function Section({
  id,
  repere,
  titre,
  chapeau,
  fonce = false,
  children,
}: {
  id: string;
  repere: string;
  titre: ReactNode;
  chapeau?: string;
  fonce?: boolean;
  children: ReactNode;
}) {
  const idTitre = `titre-${id}`;
  return (
    <section aria-labelledby={idTitre} className={fonce ? 'bg-papier-fonce' : undefined}>
      <div className="mx-auto grid max-w-6xl gap-4 border-t border-filet px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-12">
        <p className="surtitre revele self-start lg:pt-4">{repere}</p>
        <div className="min-w-0">
          <h2 id={idTitre} className="revele max-w-3xl text-titre text-texte">
            {titre}
          </h2>
          {chapeau && (
            <p className="revele mt-5 max-w-2xl text-chapeau text-texte-doux" style={delai(90)}>
              {typo(chapeau)}
            </p>
          )}
          <div className="mt-10 md:mt-12">{children}</div>
        </div>
      </div>
    </section>
  );
}

/**
 * Ligne libellé · pointillés · montant d'un plan de financement. `apres` : délai, en millisecondes, après lequel la
 * ligne paraît dans la scène du plan ; les pointillés se tracent et le montant se compte de zéro (`data-compte`).
 */
function LigneMontant({ libelle, montant, apres }: { libelle: string; montant: string; apres: number }) {
  return (
    <div className="ligne-montant scene-ligne" style={delai(apres)}>
      <dt className="text-texte-doux">{libelle}</dt>
      <span aria-hidden="true" className="pointilles" />
      <dd className="amount text-texte" data-compte="">
        {montant}
      </dd>
    </div>
  );
}

/* Plan de financement d'exemple (montants fictifs) : feuille du kit. Seule l'étiquette « Exemple » y figure : ni
   étiquette de fiabilité ni lien de source sur des montants inventés.
   Scène (`.scene`) : l'étiquette se pose comme un tampon, les lignes paraissent l'une après l'autre, les montants se
   comptent, le surligneur passe sous la prise en charge, puis la barre s'emplit. Elle rejoue quand le plan revient à
   l'écran ; la feuille se soulève au survol. */
function PlanDeFinancement() {
  return (
    <figure className="apparition scene scene-rejouable mx-auto w-full max-w-[30rem] lg:mr-0" style={delai(120)}>
      <div className="feuille feuille-vivante p-6 sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <p className="font-mono text-xs tracking-[0.06em] text-ardoise uppercase">Plan de financement</p>
          <Etiquette className="tampon">Exemple</Etiquette>
        </div>
        <p className="scene-ligne mt-3 border-b border-encre pb-3 font-display text-2xl leading-snug text-texte" style={delai(100)}>
          Formation bureautique, 35&nbsp;heures
        </p>
        <dl className="mt-5 space-y-3 text-[0.9375rem]">
          <LigneMontant apres={350} libelle="Coûts pédagogiques" montant={'1 750,00 €'} />
          <LigneMontant apres={550} libelle="Plafond horaire de l'OPCO" montant={'25,00 €/h'} />
          <LigneMontant apres={750} libelle="Durée retenue" montant={'35 h'} />
        </dl>
        <dl className="mt-5 space-y-3 border-t border-encre pt-4 text-[0.9375rem]">
          <div className="scene-ligne flex items-baseline justify-between gap-4" style={delai(1100)}>
            <dt className="font-semibold text-texte">Prise en charge OPCO</dt>
            <dd className="montant-cle text-2xl text-texte" data-compte="">875,00&nbsp;€</dd>
          </div>
          <LigneMontant apres={1400} libelle="Reste à charge" montant={'875,00 €'} />
        </dl>
        <div className="scene-ligne mt-6" aria-hidden="true" style={delai(1700)}>
          <div className="flex h-3.5 border border-encre">
            <span className="scene-barre w-1/2 bg-prusse" style={delai(1850)} />
            <span className="w-1/2 bg-papier-fonce" />
          </div>
          <div className="mt-2 flex justify-between font-mono text-xs text-texte-discret">
            <span>Financé · 50&nbsp;%</span>
            <span>Reste à charge · 50&nbsp;%</span>
          </div>
        </div>
      </div>
      <figcaption className="mt-5 text-center text-xs text-texte-discret lg:text-right">
        Exemple illustratif, montants fictifs.
      </figcaption>
    </figure>
  );
}

export default function Home() {
  return (
    <main>
      <DonneesStructurees graphe={GRAPHE} />

      {/* ================= HERO ================= */}
      <section>
        <div className="mx-auto grid max-w-6xl items-start gap-12 px-4 pt-12 pb-16 sm:px-6 sm:pt-16 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-16 lg:pt-20 lg:pb-24">
          <div>
            <p className="surtitre apparition">
              Critères officiels 2026 · {EMBEDDED_OPCOS.length} OPCO · gratuit, sans inscription
            </p>
            <h1 className="apparition mt-6 text-affiche text-texte" style={delai(60)}>
              Votre entreprise cotise. Votre formation peut être <span className="mark">prise en charge</span>.
            </h1>
            <p className="apparition mt-7 max-w-xl text-chapeau text-texte-doux" style={delai(140)}>
              Chaque année, votre entreprise verse une contribution à la formation professionnelle. Son OPCO peut en
              retour financer une formation, et d&apos;autres financeurs s&apos;y ajoutent&nbsp;: CPF, Région, France
              Travail, Transitions Pro, Agefiph, Europe. Le simulateur passe ces aides en revue et garde celles qui
              correspondent à votre projet.
            </p>
            <div className="apparition mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center" style={delai(220)}>
              <Button href="/simulateur" size="lg" fleche pleineLargeur="mobile">
                Trouver mes financements
              </Button>
              <Button href="/comprendre-les-opco" variant="ghost" size="lg">
                D&apos;abord comprendre
              </Button>
            </div>
            <p className="apparition mt-5 max-w-md text-sm text-texte-discret" style={delai(280)}>
              Chaque aide est donnée avec sa source officielle et son niveau de fiabilité. Ce qui est estimé est dit comme
              tel.
            </p>
          </div>
          <PlanDeFinancement />
        </div>
      </section>

      {/* ================= PAR PROFIL ================= */}
      <Section
        id="profils"
        repere="01 · Par profil"
        titre="Partez de votre situation"
        chapeau="Les financements ne sont pas les mêmes pour un employeur, un salarié ou une personne qui cherche un emploi. Chaque page dit qui paie quoi, à quelles conditions, avec les sources."
      >
        <ul className="cascade grid border-b border-filet sm:grid-cols-2 sm:gap-x-12">
          {PROFILS.map((p) => (
            <li key={p.href} className="group relative border-t border-filet py-5">
              <h3 className="pr-8 text-xl text-texte">
                <Link href={p.href} className="lien-etendu group-hover:text-prusse">
                  {p.titre}
                </Link>
              </h3>
              <p className="mt-1.5 max-w-md text-sm leading-relaxed text-texte-doux">{typo(p.texte)}</p>
              <Icon
                name="fleche"
                className="absolute top-6 right-0 size-5 text-prusse transition-transform duration-200 ease-out group-hover:translate-x-1"
              />
            </li>
          ))}
        </ul>
      </Section>

      {/* ================= BARÈMES ================= */}
      {/* Aperçu du référentiel /baremes-opco/ : un tableau à filets, sans carte ni montant surligné (le plan de
          financement du hero porte déjà le sien). Lisible sans JavaScript : seul `.revele` / `.cascade` anime. */}
      <Section
        id="baremes"
        repere="02 · Barèmes"
        titre="Les plafonds des OPCO, côte à côte"
        chapeau="Coût horaire et budget annuel publiés par les OPCO pour le plan de développement des compétences, avec leur niveau de fiabilité et la date de vérification de chaque OPCO. Les sources officielles sont dans le comparatif complet."
      >
        <table className="w-full border-b border-filet text-sm max-sm:block">
          <caption className="sr-only">Aperçu des barèmes de {APERCU_DES_BAREMES.length} OPCO</caption>
          <thead className="max-sm:sr-only">
            <tr className="border-b border-encre">
              <th scope="col" className="w-48 py-3 pr-4 text-left font-mono text-xs font-normal tracking-[0.06em] text-ardoise uppercase">
                Opérateur
              </th>
              <th scope="col" className="py-3 pr-4 text-left font-mono text-xs font-normal tracking-[0.06em] text-ardoise uppercase">
                Coût horaire inter-entreprises
              </th>
              <th scope="col" className="py-3 text-left font-mono text-xs font-normal tracking-[0.06em] text-ardoise uppercase">
                Budget annuel
              </th>
            </tr>
          </thead>
          <tbody className="cascade divide-y divide-filet max-sm:block">
            {APERCU_DES_BAREMES.map((l) => (
              <tr key={l.slug} className="max-sm:block max-sm:py-3">
                <th scope="row" className="py-3.5 pr-4 text-left align-top max-sm:block max-sm:p-0">
                  <Link href={`/opco/${l.slug}/`} className="lien font-display text-lg font-medium text-texte">
                    {l.nom}
                  </Link>
                  {l.verifieLe && (
                    <span className="mt-0.5 block font-mono text-xs font-normal text-texte-discret">
                      vérifié le <time dateTime={l.verifieLe}>{dateFr(l.verifieLe)}</time>
                    </span>
                  )}
                </th>
                <td className="py-3.5 pr-4 align-top text-texte max-sm:block max-sm:p-0 max-sm:pt-1">
                  <CaseDeLApercu libelle="Coût horaire inter-entreprises" valeur={l.cases.cout_horaire_inter} />
                </td>
                <td className="py-3.5 align-top text-texte max-sm:block max-sm:p-0 max-sm:pt-1">
                  <CaseDeLApercu libelle="Budget annuel" valeur={l.cases.budget_annuel} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="revele mt-6 text-sm text-texte-doux">
          Plafonds hors taxes ; l&apos;OPCO décide de chaque prise en charge.{' '}
          <Link href="/baremes-opco/" className="lien">
            Voir les {EMBEDDED_OPCOS.length}&nbsp;OPCO et leurs sources
          </Link>
        </p>
      </Section>

      {/* ================= MÉTHODE ================= */}
      <Section id="methode" repere="03 · Méthode" titre="De votre SIREN à votre plan de financement">
        {/* Chaque étape est une scène : sa vignette joue quand elle entre à l'écran, puis son filet se trace. À partir
            de 768 px, les trois étapes sont côte à côte et partent l'une après l'autre (`--depart`). */}
        <ol className="grid gap-10 md:grid-cols-3 md:gap-8">
          {ETAPES.map((e, i) => (
            <li key={e.titre} className={`scene scene-rejouable ${DEPARTS[i] ?? ''}`}>
              <VignetteEtape rang={i} />
              <div className="rule-double trace pt-4">
                <span aria-hidden="true" className="scene-ligne inline-block font-display text-5xl leading-none text-prusse italic">
                  {i + 1}
                </span>
                <h3 className="mt-4 text-xl text-texte">
                  <span className="sr-only">Étape {i + 1} : </span>
                  {e.titre}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-texte-doux">{typo(e.texte)}</p>
              </div>
            </li>
          ))}
        </ol>

        <h3 className="revele mt-16 text-2xl text-texte">Une étiquette de fiabilité sur chaque aide</h3>
        <ul className="cascade mt-6 border-b border-filet">
          {FIABILITE.map((f) => (
            <li key={f.confidence} className="grid gap-3 border-t border-filet py-4 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-6">
              <span>
                {/* L'étiquette se pose comme un tampon quand sa ligne paraît. */}
                <span className="tampon inline-flex">
                  <ConfidenceBadge confidence={f.confidence} />
                </span>
              </span>
              <p className="text-sm leading-relaxed text-texte-doux">{typo(f.texte)}</p>
            </li>
          ))}
        </ul>
      </Section>

      {/* ================= FINANCEURS ================= */}
      {/* Chaque phrase est vérifiée contre l'écran de résultats (W5) : plan de l'OPCO pour les projets salariés, catalogue
          d'aides évalué pour tout projet, aides groupées par financeur (DESIGN.md, sections 11 et 15). */}
      <Section
        id="financeurs"
        repere="04 · Financeurs"
        titre="Votre OPCO d'abord, puis les autres financeurs"
        chapeau="Pour former ou reconvertir un salarié, le simulateur part des barèmes de votre OPCO. Pour tout projet, il passe en revue un catalogue d'aides et vérifie, pour chacune, si votre situation remplit les critères publiés."
      >
        <ul className="cascade grid sm:grid-cols-2 sm:gap-x-12">
          {FAMILLES.map((f) => (
            <li key={f.titre} className="border-t border-filet py-5">
              <h3 className="text-xl text-texte">{f.titre}</h3>
              <p className="mt-1.5 max-w-md text-sm leading-relaxed text-texte-doux">{typo(f.texte)}</p>
            </li>
          ))}
        </ul>
        <p className="rule-double trace mt-6 pt-4 text-sm text-texte-doux">
          Former sans entamer le budget annuel de l&apos;entreprise&nbsp;: actions collectives, CPF, FSE+.{' '}
          <Link href="/former-sans-budget/" className="lien">
            Lire le guide Se former sans budget
          </Link>
        </p>
      </Section>

      {/* ================= LES 11 OPCO ================= */}
      <Section
        id="repertoire"
        repere="05 · Répertoire"
        titre={`Les ${EMBEDDED_OPCOS.length} opérateurs de compétences`}
        chapeau="En règle générale, une entreprise relève d'un seul OPCO, celui de la convention collective qu'elle applique. Chaque fiche rassemble les barèmes publiés, leur source et les dispositifs complémentaires."
        fonce
      >
        <div className="mb-4 flex justify-end">
          <Link href="/opco/" className="lien text-sm">
            Toutes les fiches
          </Link>
        </div>
        <table className="w-full border-b border-filet-fonce text-sm max-sm:block">
          <thead className="max-sm:sr-only">
            <tr className="border-b border-encre">
              <th scope="col" className="w-48 py-3 pr-4 text-left font-mono text-xs font-normal tracking-[0.06em] text-ardoise uppercase">
                Opérateur
              </th>
              <th scope="col" className="py-3 text-left font-mono text-xs font-normal tracking-[0.06em] text-ardoise uppercase">
                Branches couvertes
              </th>
              <th scope="col" className="w-8 py-3">
                <span className="sr-only">Fiche</span>
              </th>
            </tr>
          </thead>
          <tbody className="cascade divide-y divide-filet-fonce max-sm:block">
            {OPCOS.map((o) => (
              <tr key={o.slug} className="group relative max-sm:block max-sm:py-3">
                <th scope="row" className="py-3.5 pr-4 text-left align-top max-sm:block max-sm:p-0">
                  <Link href={`/opco/${o.slug}/`} className="lien-etendu font-display text-lg font-medium text-texte group-hover:text-prusse">
                    {o.name}
                  </Link>
                </th>
                <td className="py-3.5 align-top leading-relaxed text-texte-doux max-sm:block max-sm:p-0 max-sm:pr-8">
                  {secteurs(o.secteurs)}
                </td>
                <td className="py-3.5 text-right align-top max-sm:absolute max-sm:top-3 max-sm:right-0 max-sm:p-0">
                  <Icon name="fleche" className="inline size-5 text-prusse transition-transform duration-200 ease-out group-hover:translate-x-1" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-6 text-sm text-texte-doux">
          <strong className="font-semibold text-texte">Vous ne connaissez pas votre OPCO&nbsp;?</strong>
          {' '}Retrouvez-le par l&apos;IDCC de votre convention collective, ou par le nom ou le SIREN de l&apos;entreprise
          dans le simulateur.{' '}
          <Link href="/quel-est-mon-opco/" className="lien">
            Trouver mon OPCO
          </Link>
        </p>
      </Section>

      {/* ================= APPEL À L'ACTION ================= */}
      <BandeAppel
        id="titre-appel"
        titre="Cinq minutes pour chiffrer votre projet."
        texte="Le nom de l'entreprise et les grandes lignes de la formation suffisent."
        libelle="Trouver mes financements"
      />

      {/* ================= QUESTIONS FRÉQUENTES ================= */}
      <Section id="faq" repere="06 · Questions" titre="Questions fréquentes">
        <QuestionsFrequentes questions={QUESTIONS} sansTitre />
      </Section>

      {/* ================= ACCOMPAGNEMENT ================= */}
      <Section id="accompagnement" repere="07 · Conseil" titre="Un conseil sur votre financement">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-16">
          <div className="revele">
            <p className="max-w-xl text-chapeau text-texte-doux">
              Le simulateur et les fiches des OPCO couvrent la plupart des situations. Pour un cas particulier,
              écrivez-nous&nbsp;: un conseiller formation vous répond par e-mail sous 48&nbsp;h ouvrées. La demande de
              prise en charge, elle, se dépose par l&apos;entreprise sur le portail de son OPCO.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <Button href="/contact/" variant="secondary" size="lg" pleineLargeur="mobile">
                Poser une question
              </Button>
              {/* Adresse coupée n'importe où plutôt que de sortir de l'écran (espacement de texte à 320 px). */}
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="lien inline-flex min-h-11 max-w-full items-center font-mono text-sm [overflow-wrap:anywhere]"
              >
                {CONTACT_EMAIL}
              </a>
            </div>
          </div>
          <div>
            <p className="font-mono text-xs tracking-[0.06em] text-ardoise uppercase">Formations proposées</p>
            <ul className="cascade mt-3 border-b border-filet">
              {DOMAINES_DE_FORMATION.map((d) => (
                <li key={d.label} className="border-t border-filet py-2.5 font-display text-lg text-texte">
                  {d.label}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-texte-discret">
              Conseils assurés par{' '}
              <a href={SFG_DEVELOPPEMENT} className="lien">
                SFG Développement
              </a>
              , organisme de formation certifié Qualiopi.
            </p>
          </div>
        </div>
      </Section>
    </main>
  );
}
