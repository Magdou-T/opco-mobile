'use client';

/* ============================================================
   Montant express (hero de l'accueil ; conception du référentiel des barèmes, section 8 ; maquette validée le
   30/11/2026, docs/superpowers/maquettes/2026-11-30-montant-express.html). Trois réponses (entreprise ou convention
   collective, durée, coût HT) et la prise en charge des frais pédagogiques par l'OPCO, seul montant surligné de
   l'accueil.

   Lot initial léger : ni le calcul ni les données des OPCO. `lib/montant-express.ts` arrive par `import()` au premier
   focus dans l'encart (garde : tests/modules.test.ts). Sans JavaScript, le formulaire envoie ses valeurs au simulateur
   (`GET /simulateur/`), qui les reprend (`etatDepuisAdresse`).
   ============================================================ */

import Link from 'next/link';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { FormEvent, Ref } from 'react';
import type { EntrepriseInfo } from '@opco/core';
import type { IssueMontantExpress, TypeDeFormation } from '@/lib/montant-express';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { CHAMP, ZoneErreur } from '@/components/ui/Champ';
import { ConfidenceBadge } from '@/components/ui/ConfidenceBadge';
import { Etiquette } from '@/components/ui/Etiquette';
import { useRechercheEntreprises } from '@/hooks/useRechercheEntreprises';
import { delai } from '@/lib/apparition';
import { idccSaisi, siretAInterroger } from '@/lib/encart-express';
import { dateFr, formatEuro } from '@/lib/format';
import { INSECABLE } from '@/lib/insecable';
import { LIEN_MENTIONS } from '@/lib/mentions';
import { suivreEvenement } from '@/lib/mesure-audience';
import { numeroLisible } from '@/lib/numeros';
import { lireNombre } from '@/lib/saisie';
import { interrogerTableSiretOpco } from '@/lib/table-siret-opco';
import type { LectureSiro } from '@/lib/table-siret-opco';

type ModuleDuCalcul = typeof import('@/lib/montant-express');

const LIBELLE = 'marginalia mb-1.5 block';
const AIDE = 'mt-1.5 text-sm leading-snug text-texte-discret';
/** Lien ou bouton-lien : cible de 44 px sous 1 024 px (DESIGN.md, section 7), comme dans le simulateur. */
const LIEN = 'lien inline-flex min-h-11 items-center lg:min-h-9';

interface Erreurs {
  entreprise?: string;
  heures?: string;
  cout?: string;
  calcul?: string;
}

/** Hôte lisible d'une source (« akto.fr ») ; l'adresse entière si elle ne se lit pas. */
function hote(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function LigneMontant({ libelle, valeur }: { libelle: string; valeur: string }) {
  return (
    <div className="ligne-montant">
      <dt className="text-texte-doux">{libelle}</dt>
      <span aria-hidden="true" className="pointilles" />
      <dd className="amount text-texte">{valeur}</dd>
    </div>
  );
}

export function MontantExpress() {
  const id = useId();
  const [mode, setMode] = useState<'entreprise' | 'idcc'>('entreprise');
  const [texte, setTexte] = useState('');
  const [entreprise, setEntreprise] = useState<EntrepriseInfo | null>(null);
  const [siret, setSiret] = useState<string | null>(null);
  const [siro, setSiro] = useState<LectureSiro | null>(null);
  const [idcc, setIdcc] = useState('');
  const [heures, setHeures] = useState('');
  const [cout, setCout] = useState('');
  const [type, setType] = useState<TypeDeFormation>('transverse');
  const [erreurs, setErreurs] = useState<Erreurs>({});
  const [calcul, setCalcul] = useState<ModuleDuCalcul | null>(null);
  const [issue, setIssue] = useState<IssueMontantExpress | null>(null);
  const [enCours, setEnCours] = useState(false);
  const chargement = useRef<Promise<ModuleDuCalcul> | null>(null);
  const lecture = useRef<{ controleur: AbortController; promesse: Promise<LectureSiro | null> } | null>(null);
  const titreResultat = useRef<HTMLHeadingElement>(null);
  const premierChamp = useRef<HTMLInputElement>(null);
  const carteEntreprise = useRef<HTMLDivElement>(null);
  const focusApres = useRef<'resultat' | 'champ' | 'entreprise' | null>(null);
  // Génération de la saisie : tout changement d'entreprise ou de mode l'incrémente ; un calcul lancé avant est écarté.
  const generation = useRef(0);

  useEffect(() => {
    const cible = focusApres.current;
    if (!cible) return;
    focusApres.current = null;
    (cible === 'resultat' ? titreResultat : cible === 'entreprise' ? carteEntreprise : premierChamp).current?.focus();
  });
  useEffect(() => () => lecture.current?.controleur.abort(), []);

  /** Le calcul et les données, chargés une fois ; un échec (hors ligne) permet un nouvel essai. */
  const charger = (): Promise<ModuleDuCalcul> => {
    chargement.current ??= import('@/lib/montant-express').then(
      (m) => {
        setCalcul(m);
        return m;
      },
      (e: unknown) => {
        chargement.current = null;
        throw e;
      },
    );
    return chargement.current;
  };
  const precharger = () => {
    charger().catch(() => undefined);
  };
  // Suggestions : l'API Recherche d'entreprises, résultats lus par le cœur chargé à la demande (déjà là le plus souvent :
  // le premier focus l'a demandé).
  const { results, loading, error, hasSearched, search, clear } = useRechercheEntreprises(async (bruts) =>
    (await charger()).lireEntreprises(bruts),
  );

  const oublierLaTable = () => {
    generation.current += 1;
    lecture.current?.controleur.abort();
    lecture.current = null;
    setSiro(null);
    setSiret(null);
  };

  const saisirEntreprise = (valeur: string) => {
    setTexte(valeur);
    if (entreprise) setEntreprise(null);
    oublierLaTable();
    search(valeur);
  };

  const choisirEntreprise = (e: EntrepriseInfo) => {
    setEntreprise(e);
    setErreurs((avant) => ({ ...avant, entreprise: undefined }));
    clear();
    oublierLaTable();
    const numero = siretAInterroger(texte, e);
    setSiret(numero);
    if (numero) {
      const controleur = new AbortController();
      const promesse = interrogerTableSiretOpco(numero, controleur.signal).then(
        (r) => {
          if (!controleur.signal.aborted) setSiro(r);
          return r;
        },
        () => null,
      );
      lecture.current = { controleur, promesse };
    }
    focusApres.current = 'entreprise';
    precharger();
  };

  const changerEntreprise = () => {
    setEntreprise(null);
    oublierLaTable();
    focusApres.current = 'champ';
  };

  const basculer = (vers: 'entreprise' | 'idcc') => {
    setMode(vers);
    setEntreprise(null);
    oublierLaTable();
    clear();
    setErreurs({});
    focusApres.current = 'champ';
  };

  const idccValide = idccSaisi(idcc);
  const libelleConvention = mode === 'idcc' && idccValide && calcul ? calcul.libelleDeConvention(idccValide) : null;
  const choixDuType = useMemo(() => {
    if (!calcul) return false;
    if (mode === 'idcc') return idccValide != null && calcul.typeDistingue(calcul.identifierOpco({ entreprise: null, idcc: idccValide, siro: null }), null);
    if (!entreprise) return false;
    return calcul.typeDistingue(calcul.identifierOpco({ entreprise, idcc: null, siro }), entreprise.tailleSuggeree);
  }, [calcul, mode, idccValide, entreprise, siro]);

  const calculer = async (evenement: FormEvent<HTMLFormElement>) => {
    evenement.preventDefault();
    const lusHeures = lireNombre(heures, { min: 1, max: 10_000 });
    const lusCout = lireNombre(cout, { decimal: true, euros: true, min: 1, max: 10_000_000 });
    const nouvelles: Erreurs = {
      entreprise:
        mode === 'entreprise' && !entreprise
          ? 'Choisissez votre entreprise dans la liste, ou saisissez votre convention collective.'
          : mode === 'idcc' && !idccValide
            ? 'Saisissez le code de votre convention collective : quatre chiffres au plus.'
            : undefined,
      heures: lusHeures.erreur ?? (lusHeures.valeur == null ? 'Saisissez la durée de la formation, en heures.' : undefined),
      cout: lusCout.erreur ?? (lusCout.valeur == null ? 'Saisissez le coût de la formation, hors taxes.' : undefined),
    };
    setErreurs(nouvelles);
    if (nouvelles.entreprise || nouvelles.heures || nouvelles.cout || lusHeures.valeur == null || lusCout.valeur == null) return;

    // Lu avant toute attente : la saisie de ce calcul, pas celle qui suivrait.
    const maGeneration = generation.current;
    const lectureDuCalcul = lecture.current;
    setEnCours(true);
    try {
      const m = await charger();
      const lue = mode === 'entreprise' && lectureDuCalcul ? await lectureDuCalcul.promesse : null;
      if (generation.current !== maGeneration) return;
      const resultat = m.montantExpress(
        {
          entreprise: mode === 'entreprise' ? entreprise : null,
          siret: mode === 'entreprise' ? siret : null,
          idcc: mode === 'idcc' ? idccValide : null,
          siro: mode === 'entreprise' && siret ? (lue ?? { statut: 'erreur' }) : null,
          heures: lusHeures.valeur,
          cout: lusCout.valeur,
          type: choixDuType ? type : 'transverse',
        },
        new Date(),
      );
      setIssue(resultat);
      // Mesure d'audience : le nom de l'OPCO seulement, jamais la saisie ni le montant.
      suivreEvenement('Calcul', 'Montant express', resultat.type === 'montant' ? resultat.opco.nom : 'Sans montant');
      focusApres.current = 'resultat';
    } catch {
      setErreurs({ calcul: "Le calcul n'a pas pu être chargé. Vérifiez votre connexion, puis réessayez." });
    } finally {
      setEnCours(false);
    }
  };

  const modifier = () => {
    setIssue(null);
    focusApres.current = mode === 'entreprise' && entreprise ? 'entreprise' : 'champ';
  };

  const idChamp = (nom: string) => `${id}-${nom}`;
  const decrit = (nom: keyof Erreurs) => (erreurs[nom] ? `${idChamp(nom)}-erreur` : undefined);

  return (
    <div className="apparition mx-auto w-full max-w-[30rem] lg:mr-0" style={delai(120)}>
      <div className="feuille p-6 sm:p-8" onFocus={precharger}>
        <div className="flex items-center justify-between gap-3">
          <p className="font-mono text-xs tracking-[0.06em] text-ardoise uppercase">Montant express</p>
          {issue?.type === 'montant' && <Etiquette>{`Barème ${issue.annee}`}</Etiquette>}
        </div>

        {issue ? (
          <Resultat issue={issue} titreRef={titreResultat} onModifier={modifier} />
        ) : (
          <form action="/simulateur/" method="get" noValidate onSubmit={calculer} aria-labelledby={idChamp('titre')}>
            <h2 id={idChamp('titre')} className="mt-3 border-b border-encre pb-3 text-2xl leading-snug text-texte">
              Ce que votre OPCO prend en charge, en trois réponses
            </h2>

            <fieldset disabled={enCours} className="m-0 min-w-0 border-0 p-0">
            {mode === 'entreprise' ? (
              <div className="mt-5">
                <label htmlFor={idChamp('entreprise')} className={LIBELLE}>
                  Votre entreprise
                </label>
                <ZoneErreur id={`${idChamp('entreprise')}-erreur`} erreur={erreurs.entreprise} />
                {entreprise ? (
                  <div
                    ref={carteEntreprise}
                    tabIndex={-1}
                    className="flex items-baseline justify-between gap-3 rounded-champ border border-filet-fort bg-white px-4 py-2.5"
                  >
                    <span className="min-w-0">
                      <span className="block font-semibold break-words text-texte">{entreprise.nom}</span>
                      <span className="block font-mono text-xs text-texte-discret">
                        {siret ? `SIRET ${numeroLisible(siret)}` : `SIREN ${numeroLisible(entreprise.siren)}`}
                      </span>
                    </span>
                    <button type="button" onClick={changerEntreprise} className={`${LIEN} shrink-0 text-sm`}>
                      Changer
                    </button>
                    <input type="hidden" name="siren" value={siret ?? entreprise.siren} />
                  </div>
                ) : (
                  <input
                    ref={premierChamp}
                    id={idChamp('entreprise')}
                    name="entreprise"
                    type="text"
                    value={texte}
                    onChange={(e) => saisirEntreprise(e.target.value)}
                    placeholder="Nom, SIREN ou SIRET"
                    autoComplete="off"
                    aria-invalid={erreurs.entreprise ? true : undefined}
                    aria-describedby={decrit('entreprise')}
                    className={CHAMP}
                  />
                )}
                <div role="status" aria-live="polite" className="text-sm">
                  {!entreprise && loading && <p className="mt-2 text-texte-doux">Recherche en cours…</p>}
                  {!entreprise && error && <p className="mt-2 font-medium text-rouge">{error}</p>}
                  {!entreprise && !loading && !error && hasSearched && results.length === 0 && (
                    <p className="mt-2 text-texte-doux">Aucune entreprise trouvée. Vérifiez le nom ou le numéro.</p>
                  )}
                </div>
                {!entreprise && results.length > 0 && (
                  <ul
                    role="list"
                    aria-label="Entreprises trouvées"
                    className="max-h-64 divide-y divide-filet overflow-y-auto border border-t-0 border-filet-fort bg-white"
                  >
                    {results.map((e) => (
                      <li key={e.siren}>
                        <button
                          type="button"
                          onClick={() => choisirEntreprise(e)}
                          className="block w-full px-4 py-3 text-left transition-[background-color] hover:bg-papier-fonce focus-visible:bg-papier-fonce focus-visible:outline-offset-[-3px]"
                        >
                          <span className="block font-semibold break-words text-texte">{e.nom}</span>
                          <span className="block font-mono text-xs text-texte-discret">
                            {[`SIREN ${numeroLisible(e.siren)}`, e.siege.commune].filter(Boolean).join(' · ')}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <p className={AIDE}>
                  <button type="button" onClick={() => basculer('idcc')} className={LIEN}>
                    Je connais ma convention collective
                  </button>
                </p>
              </div>
            ) : (
              <div className="mt-5">
                <label htmlFor={idChamp('idcc')} className={LIBELLE}>
                  Votre convention collective (IDCC)
                </label>
                <ZoneErreur id={`${idChamp('entreprise')}-erreur`} erreur={erreurs.entreprise} />
                <input
                  ref={premierChamp}
                  id={idChamp('idcc')}
                  name="idcc"
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={idcc}
                  onChange={(e) => setIdcc(e.target.value)}
                  placeholder="Ex&nbsp;: 1979"
                  autoComplete="off"
                  aria-invalid={erreurs.entreprise ? true : undefined}
                  aria-describedby={[decrit('entreprise'), `${idChamp('idcc')}-aide`].filter(Boolean).join(' ')}
                  className={CHAMP}
                />
                <p id={`${idChamp('idcc')}-aide`} className={AIDE} aria-live="polite">
                  {libelleConvention ? `${libelleConvention}. ` : ''}
                  Le code figure sur le bulletin de paie.{' '}
                  <button type="button" onClick={() => basculer('entreprise')} className={LIEN}>
                    Chercher par entreprise
                  </button>
                </p>
              </div>
            )}

            <div className="mt-5 grid grid-cols-2 gap-3.5">
              <div>
                <label htmlFor={idChamp('heures')} className={LIBELLE}>
                  Durée
                </label>
                <ZoneErreur id={`${idChamp('heures')}-erreur`} erreur={erreurs.heures} />
                <div className="relative">
                  <input
                    id={idChamp('heures')}
                    name="heures"
                    type="text"
                    inputMode="numeric"
                    value={heures}
                    onChange={(e) => setHeures(e.target.value)}
                    placeholder="35"
                    autoComplete="off"
                    aria-invalid={erreurs.heures ? true : undefined}
                    aria-describedby={decrit('heures')}
                    className={`${CHAMP} pr-10`}
                  />
                  <span aria-hidden="true" className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 font-mono text-texte-discret">
                    h
                  </span>
                  <span className="sr-only"> en heures</span>
                </div>
              </div>
              <div>
                <label htmlFor={idChamp('cout')} className={LIBELLE}>
                  Coût HT
                </label>
                <ZoneErreur id={`${idChamp('cout')}-erreur`} erreur={erreurs.cout} />
                <div className="relative">
                  <input
                    id={idChamp('cout')}
                    name="cout"
                    type="text"
                    inputMode="decimal"
                    value={cout}
                    onChange={(e) => setCout(e.target.value)}
                    placeholder="2 100"
                    autoComplete="off"
                    aria-invalid={erreurs.cout ? true : undefined}
                    aria-describedby={decrit('cout')}
                    className={`${CHAMP} pr-10`}
                  />
                  <span aria-hidden="true" className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 font-mono text-texte-discret">
                    €
                  </span>
                </div>
              </div>
            </div>

            {choixDuType && (
              <fieldset className="mt-5">
                <legend className={LIBELLE}>Type de formation</legend>
                <div className="grid grid-cols-2 border border-filet-fort bg-white">
                  {(
                    [
                      ['transverse', 'Transverse'],
                      ['metier', 'Métier (CQP, certification)'],
                    ] as const
                  ).map(([valeur, libelle], rang) => (
                    <label
                      key={valeur}
                      className={`flex min-h-12 cursor-pointer items-center gap-2.5 px-3 py-2 text-sm font-medium text-texte ${rang > 0 ? 'border-l border-filet-fort' : ''} ${type === valeur ? 'bg-papier-fonce' : ''}`}
                    >
                      <input type="radio" name="type" value={valeur} checked={type === valeur} onChange={() => setType(valeur)} />
                      {libelle}
                    </label>
                  ))}
                </div>
                <p className={AIDE}>Votre OPCO publie deux plafonds horaires différents.</p>
              </fieldset>
            )}

            </fieldset>

            <ZoneErreur id={`${idChamp('calcul')}-erreur`} erreur={erreurs.calcul} />
            <div className="mt-6">
              <Button type="submit" variant="secondary" pleineLargeur="mobile" disabled={enCours}>
                {enCours ? 'Calcul en cours…' : 'Calculer la prise en charge'}
              </Button>
            </div>
            <p className={AIDE}>
              Calcul dans votre navigateur, sans cookie. Seul le SIRET part vers data.gouv.fr, pour trouver l&apos;OPCO.{' '}
              <Link href={`${LIEN_MENTIONS.href}#donnees`} className={LIEN}>
                {LIEN_MENTIONS.libelle}
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}

/** Résultat dans la même feuille : le nom de l'OPCO en titre (il reçoit le focus), puis le montant ou la raison de son absence. */
function Resultat({
  issue,
  titreRef,
  onModifier,
}: {
  issue: IssueMontantExpress;
  titreRef: Ref<HTMLHeadingElement>;
  onModifier: () => void;
}) {
  const titre = issue.type === 'montant' ? issue.opco.nom : (issue.opco?.nom ?? issue.titre);
  return (
    <div aria-live="polite" className="mt-4">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
        <h2 ref={titreRef} tabIndex={-1} className="text-2xl leading-snug text-texte">
          {titre}
        </h2>
        {issue.branche && <Etiquette variante="flottante">{issue.branche}</Etiquette>}
      </div>
      {issue.certitude && <p className="mt-1.5 text-sm leading-snug text-texte-discret">{issue.certitude}</p>}

      {issue.type === 'montant' ? (
        <>
          {issue.enAttente && (
            <p className="mt-2 text-sm text-texte-doux">
              Barème {issue.annee}, en attente de la publication {issue.annee + 1}.
            </p>
          )}
          <dl className="mt-5 space-y-3 text-[0.9375rem]">
            {issue.plafondHoraire != null && (
              <>
                <LigneMontant libelle="Plafond horaire" valeur={`${formatEuro(issue.plafondHoraire)}/h`} />
                <LigneMontant libelle="Durée retenue" valeur={`${issue.heures}${INSECABLE}h`} />
              </>
            )}
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 border-t border-encre pt-4">
              <dt className="flex flex-wrap items-center gap-2 font-semibold text-texte">
                Frais pédagogiques pris en charge
                <ConfidenceBadge confidence={issue.pedagogie.confiance} />
              </dt>
              <dd className="montant-cle text-2xl text-texte">{formatEuro(issue.pedagogie.finance)}</dd>
            </div>
            <LigneMontant libelle={`Reste à charge sur ${formatEuro(issue.cout)} HT`} valeur={formatEuro(issue.pedagogie.reste)} />
          </dl>
          {issue.avertissements.length > 0 && (
            <Callout tone="avertissement" className="mt-4">
              {issue.avertissements.map((a) => (
                <p key={a} className="[&+&]:mt-2">
                  {a}
                </p>
              ))}
            </Callout>
          )}

          {(issue.salaires != null || issue.fraisAnnexesPrevus) && (
            <div className="mt-5 border-t border-dashed border-filet-fort pt-3">
              <p className="font-mono text-xs tracking-[0.05em] text-ardoise uppercase">En plus, selon le barème</p>
              <dl className="mt-2 space-y-3 text-[0.9375rem]">
                {issue.salaires != null && <LigneMontant libelle="Salaires" valeur={formatEuro(issue.salaires)} />}
                {issue.fraisAnnexesPrevus && (
                  <div className="ligne-montant">
                    <dt className="text-texte-doux">Frais annexes</dt>
                    <span aria-hidden="true" className="pointilles" />
                    <dd className="text-texte-doux">à chiffrer dans le simulateur</dd>
                  </div>
                )}
              </dl>
            </div>
          )}

          <p className="mt-5 font-mono text-xs leading-relaxed text-texte-discret">
            Source&nbsp;:{' '}
            <a href={issue.source.url} target="_blank" rel="noopener noreferrer" className={LIEN}>
              {hote(issue.source.url)}
              <span className="sr-only"> (nouvel onglet)</span>
            </a>
            {issue.source.date && ` · vérifié le ${dateFr(issue.source.date)}`}
          </p>
          <p className="mt-2 text-sm leading-snug text-texte-discret">Hypothèses&nbsp;: {issue.hypotheses}</p>

          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Button href={issue.adresseSimulateur} fleche pleineLargeur="mobile">
              Affiner dans le simulateur
            </Button>
            <Link href={issue.cheminBareme} className={`${LIEN} text-sm`}>
              {issue.branche ? 'Le barème de la branche en détail' : `La fiche ${issue.opco.nom}`}
            </Link>
          </div>
        </>
      ) : (
        <>
          <Callout tone="avertissement" titre={issue.opco ? issue.titre : undefined} className="mt-4">
            {issue.message}
          </Callout>
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Button href={issue.adresseSimulateur} fleche pleineLargeur="mobile">
              Chiffrer dans le simulateur
            </Button>
            {issue.ficheOpco && issue.opco ? (
              <Link href={issue.ficheOpco} className={`${LIEN} text-sm`}>
                {`La fiche ${issue.opco.nom}`}
              </Link>
            ) : (
              <Link href="/contact/" className={`${LIEN} text-sm`}>
                Poser une question
              </Link>
            )}
          </div>
        </>
      )}

      <p className="mt-5">
        <button type="button" onClick={onModifier} className={`${LIEN} text-sm`}>
          Modifier mes réponses
        </button>
      </p>
    </div>
  );
}
