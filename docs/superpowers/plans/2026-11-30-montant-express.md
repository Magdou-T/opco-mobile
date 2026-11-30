# Montant express (lot B du référentiel des barèmes) : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** dans le hero de l'accueil, un encart qui donne en quelques secondes la prise en charge des frais pédagogiques par l'OPCO, à partir de l'entreprise (ou de l'IDCC), de la durée et du coût HT.

**Architecture :** un composant client léger (`components/accueil/MontantExpress.tsx`) remplace la feuille d'exemple du hero. Il ne porte ni le calcul ni les données : `lib/montant-express.ts` (fonctions pures autour de `calculateFunding` et `resoudreOpco`) se charge par `import()` au premier focus de l'encart. L'OPCO vient d'abord de la Table SIRET-OPCO (API tabulaire de data.gouv.fr, `lib/table-siret-opco.ts`), sinon de la table des conventions collectives. « Affiner dans le simulateur » passe par `adresseDuSimulateur`, étendue avec `idcc`, `siren`, `entreprise`, `heures`, `cout` et `type`.

**Tech Stack :** Next.js 16 (export statique), React 19, TypeScript, Tailwind 4, `@opco/core`, tests `node:test` lancés par `tsx`.

**Spec :** `docs/superpowers/specs/2026-11-30-referentiel-baremes-design.md`, section 8 (fait autorité), et `apps/web/DESIGN.md`. Maquette validée par l'utilisateur le 30/11/2026 : `docs/superpowers/maquettes/2026-11-30-montant-express.html`.

## Global Constraints

- Aucun montant inventé : tout chiffre affiché sort de `calculateFunding` ou de `packages/core/data`. Aucun calcul de montant refait à la main.
- `packages/core/src/schema.ts` et `calculator.ts` ne changent pas (partagés avec l'application mobile).
- Pas de choix « intra » : `calculator.ts` ne lit pas `cout_horaire_intra`.
- Le montant surligné (`.montant-cle`) est la prise en charge des frais pédagogiques, seul montant surligné de l'accueil. Le reste à charge n'est jamais négatif (ni `-0`).
- Aucun cookie, aucun stockage, aucune donnée envoyée ailleurs qu'aux deux API permises. Jamais d'appel à `api.francecompetences.fr`.
- Table SIRET-OPCO : ressource `b2452a3d-7786-4a26-99c3-0389fbb3763e`, filtre `SIRET__exact`. Quand elle répond, elle l'emporte sur `idcc-opco.json` et donne la certitude `confirme`. Colonnes : `OPCO_PROPRIETAIRE` = OPCO de rattachement ; `OPCO_GESTION` = OPCO délégataire de gestion outre-mer (toujours AKTO, souvent vide). Les deux remplies et différentes : aucun montant, renvoi au simulateur. Échec ou absence de réponse : repli sur la table des conventions, signalé.
- Le lot initial de l'accueil n'embarque ni le calcul ni les données des OPCO : garde dans `apps/web/tests/modules.test.ts`.
- Charte : bleu de Prusse pour l'action, Newsreader / Instrument Sans / DM Mono, filets, aucune ombre douce ni dégradé, angles de 2 ou 3 px. Jamais de tiret cadratin. Apostrophes droites dans le code, espaces insécables avant « : ; ? ! ».
- Lisible sans JavaScript : le formulaire envoie ses valeurs au simulateur (`GET /simulateur/`).
- Travail dans le worktree `C:\Users\magdo\Desktop\Claude\Claude_OPCO\opco-mobile-montant-express`, branche `feature/montant-express` (depuis `main` d555bc8). Commits locaux seulement : ni push, ni PR, ni fusion, ni dépôt sans accord explicite de l'utilisateur.

## Review Focus

1. **Entreprise de 50 salariés et plus** : `calculateFunding` rend `pdcFerme` et 0 € ; l'encart ne doit pas surligner 0 € mais expliquer la règle des 50 salariés (test dans la tâche 3).
2. **Enveloppe épuisée** (AKTO, IDCC 0573, regroupement `akto-pdc-2026-epuise`) : 0 € financé ; l'encart dit que l'enveloppe est épuisée, sans montant (tâche 3).
3. **Tranche d'effectif inconnue ou à cheval** (`tailleSuggeree` null) et mode IDCC : calcul fait pour moins de 11 salariés, dit dans les hypothèses (tâche 3).
4. **Saisie du SIRET d'un établissement** plutôt que du SIREN : c'est ce SIRET qui part à la Table SIRET-OPCO, pas celui du siège (tâche 4, fonction `siretAInterroger`).
5. **Réponse de la Table SIRET-OPCO en anomalie** (ligne trouvée, `OPCO_PROPRIETAIRE` vide) ou nom d'OPCO inconnu : repli sur la convention collective, signalé comme une absence de réponse (tâches 1 et 3).

---

## Avant de commencer

- [ ] Dans le worktree, installer et vérifier la base :

```powershell
cd C:\Users\magdo\Desktop\Claude\Claude_OPCO\opco-mobile-montant-express
npm ci
npm run test:web
```

Attendu : tous les tests passent (état de `main`).

---

### Task 1 : lecture de la Table SIRET-OPCO

**Files :**
- Create : `apps/web/src/lib/table-siret-opco.ts`
- Test : `apps/web/tests/table-siret-opco.test.ts`

**Interfaces :**
- Consumes : rien du site ; aucune importation de valeur de `@opco/core` (module léger, chargé avec l'encart).
- Produces :
  - `RESSOURCE_TABLE_SIRET_OPCO = 'b2452a3d-7786-4a26-99c3-0389fbb3763e'`
  - `adresseTableSiretOpco(siret: string): string` : `https://tabular-api.data.gouv.fr/api/resources/<ressource>/data/?SIRET__exact=<siret>`
  - `slugDepuisNomSiro(nom: string | null): string | null`
  - `type LectureSiro = { statut: 'trouve'; idcc: string | null; proprietaire: string | null; gestion: string | null } | { statut: 'absent' } | { statut: 'erreur' }` (`proprietaire` et `gestion` sont des slugs de nos fiches)
  - `lireReponseSiro(json: unknown): LectureSiro`
  - `interrogerTableSiretOpco(siret: string, signal?: AbortSignal): Promise<LectureSiro>`

- [ ] **Step 1 : écrire les tests qui échouent**

```ts
test('les onze libellés de la table mènent aux slugs des fiches', () => {
  const attendus = {
    AFDAS: 'afdas', AKTO: 'akto', ATLAS: 'atlas', CONSTRUCTYS: 'constructys', "L'OPCOMMERCE": 'opcommerce',
    OCAPIAT: 'ocapiat', OPCO2I: 'opco2i', 'OPCO EP': 'opco-ep', 'OPCO MOBILITES': 'opco-mobilites',
    'OPCO SANTE': 'opco-sante', 'UNIFORMATION COHESION SOCIALE': 'uniformation',
  };
  for (const [nom, slug] of Object.entries(attendus)) assert.equal(slugDepuisNomSiro(nom), slug, nom);
  // Chaque slug existe dans les données embarquées.
  for (const slug of Object.values(attendus)) assert.ok(EMBEDDED_OPCOS.some((o) => o.slug === slug), slug);
  assert.equal(slugDepuisNomSiro('OPCO INCONNU'), null);
  assert.equal(slugDepuisNomSiro(null), null);
});
test('réponse avec une ligne', () => {
  assert.deepEqual(lireReponseSiro({ data: [{ SIRET: '91930271100016', IDCC: '1486', OPCO_PROPRIETAIRE: 'ATLAS', OPCO_GESTION: 'AKTO' }] }),
    { statut: 'trouve', idcc: '1486', proprietaire: 'atlas', gestion: 'akto' });
});
test('ligne en anomalie déclarative : trouvée, sans OPCO', () => {
  assert.deepEqual(lireReponseSiro({ data: [{ SIRET: '00000000000000', IDCC: null, OPCO_PROPRIETAIRE: null, OPCO_GESTION: null }] }),
    { statut: 'trouve', idcc: null, proprietaire: null, gestion: null });
});
test('aucune ligne : absent ; réponse illisible : erreur', () => {
  assert.deepEqual(lireReponseSiro({ data: [] }), { statut: 'absent' });
  for (const brut of [null, 'x', {}, { data: 'x' }]) assert.deepEqual(lireReponseSiro(brut), { statut: 'erreur' });
});
test('adresse : ressource et filtre exact, SIRET de 14 chiffres seulement', async () => {
  assert.equal(adresseTableSiretOpco('10495579400011'),
    'https://tabular-api.data.gouv.fr/api/resources/b2452a3d-7786-4a26-99c3-0389fbb3763e/data/?SIRET__exact=10495579400011');
  assert.deepEqual(await interrogerTableSiretOpco('123'), { statut: 'absent' }); // aucun appel réseau
});
test('réseau ou HTTP en échec : erreur', async () => {
  // globalThis.fetch remplacé le temps du test : rejet, puis réponse 503.
});
test('le module ne pose ni cookie ni stockage, et n’appelle pas France compétences', () => {
  const texte = readFileSync(new URL('../src/lib/table-siret-opco.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(texte, /localStorage|sessionStorage|document\.cookie|francecompetences/);
});
```

- [ ] **Step 2 : lancer les tests pour les voir échouer**

Run : `node --import tsx --test apps/web/tests/table-siret-opco.test.ts`. Attendu : échec, module introuvable.

- [ ] **Step 3 : écrire `lib/table-siret-opco.ts`**

`slugDepuisNomSiro` : comparaison sur le nom en capitales, sans accents, sans apostrophe ni espace (« L'OPCOMMERCE » et « OPCOMMERCE » donnent `opcommerce`). `interrogerTableSiretOpco` : `fetch` en `GET`, sans en-tête ni identifiant (`credentials: 'omit'`) ; une erreur levée (réseau, `AbortError` exclue : relancée) ou un statut HTTP hors 2xx donnent `{ statut: 'erreur' }`. En tête du fichier, une phrase qui cite le dictionnaire de données de France compétences (TABLE SIRO V2, 31/07/2025) pour le sens des deux colonnes.

- [ ] **Step 4 : relancer les tests** : tous passent.

- [ ] **Step 5 : commit**

```powershell
git add apps/web/src/lib/table-siret-opco.ts apps/web/tests/table-siret-opco.test.ts
git commit -m "site : lecture de la Table SIRET-OPCO (API tabulaire de data.gouv.fr)"
```

---

### Task 2 : le simulateur reprend ce que l'encart a saisi

**Files :**
- Modify : `apps/web/src/lib/adresse-simulateur.ts`
- Modify : `apps/web/src/lib/entreprise.ts` (nouvelle fonction `rechercheAuDemarrage`)
- Modify : `apps/web/src/components/wizard/StepIdentification.tsx` (un effet au montage)
- Test : `apps/web/tests/adresse-simulateur.test.ts`, `apps/web/tests/entreprise.test.ts`

**Interfaces :**
- Consumes : `normaliserIdcc`, `resolveIdccToOpco` (`@opco/core`) ; `coutsDeFormation` (`lib/parcours.ts`).
- Produces :
  - `interface ParametresSimulateur { opco?: string; branche?: string; idcc?: string; siren?: string; entreprise?: string; heures?: number; cout?: number; type?: 'transverse' | 'metier' }`
  - `adresseDuSimulateur(p: ParametresSimulateur): string` : paramètres dans cet ordre, absents omis ; sans paramètre, `/simulateur/`. Les appels existants (`{ opco }`, `{ opco, branche }`) rendent la même adresse qu'avant.
  - `etatDepuisAdresse(recherche: string, opcos: readonly OpcoData[]): Partial<WizardState>` étendue (règles ci-dessous).
  - `rechercheAuDemarrage(state: Pick<WizardState, 'companyName' | 'sirenNumber' | 'opcoKnown'>): string | null`

Règles de lecture (chaque valeur invalide est ignorée seule) :
- `opco` (et `branche`) : inchangé ; un `opco` valide l'emporte sur `idcc`.
- `idcc` : `normaliserIdcc`, puis `resolveIdccToOpco` ; si l'OPCO est dans `opcos` : `opcoKnown: true`, `selectedOpcoSlug`, `detectedIdcc`, `idccEtablissements: [idcc]` et, si une variante de cet OPCO liste cet IDCC, `selectedBrancheId`.
- `siren` : chiffres seuls après retrait des espaces, 9 ou 14 chiffres, donne `companyName` (texte de la recherche) ; sinon `entreprise` (texte libre du formulaire sans JavaScript), rogné, de 2 à 120 caractères, donne `companyName`.
- `heures` : nombre fini de 1 à 10 000 ; `cout` : nombre fini de 1 à 10 000 000 ; posés ensemble ou seuls par `coutsDeFormation(cout, heures)`.
- `type` : `metier` donne `formationType: 'certification'`, `transverse` donne `'non_certifiante'`.

- [ ] **Step 1 : tests qui échouent** (dans `adresse-simulateur.test.ts`, les tests actuels restent)

```ts
test('aller-retour de tout ce que l’encart transmet', () => {
  const adresse = adresseDuSimulateur({ siren: '000000000', heures: 35, cout: 2100, type: 'metier' });
  assert.equal(adresse, '/simulateur/?siren=000000000&heures=35&cout=2100&type=metier');
  assert.deepEqual(etatDepuisAdresse(new URL(adresse, 'https://x').search, EMBEDDED_OPCOS), {
    companyName: '000000000', durationHours: 35, pedagogyCostTotal: 2100, pedagogyCostPerHour: 60, formationType: 'certification',
  });
});
test('IDCC 1979 : AKTO, branche HCR', () => {
  assert.deepEqual(etatDepuisAdresse('?idcc=1979', EMBEDDED_OPCOS), {
    opcoKnown: true, selectedOpcoSlug: 'akto', detectedIdcc: '1979', idccEtablissements: ['1979'], selectedBrancheId: 'hcr',
  });
});
test('IDCC inconnu ou échappatoire : ignoré ; opco valide prioritaire', () => {
  assert.deepEqual(etatDepuisAdresse('?idcc=9999', EMBEDDED_OPCOS), {});
  assert.deepEqual(etatDepuisAdresse('?idcc=abc', EMBEDDED_OPCOS), {});
  assert.equal(etatDepuisAdresse('?opco=opco-ep&idcc=1979', EMBEDDED_OPCOS).selectedOpcoSlug, 'opco-ep');
});
test('valeurs hors bornes ignorées une à une', () => {
  assert.deepEqual(etatDepuisAdresse('?heures=0&cout=-5&type=intra&siren=12', EMBEDDED_OPCOS), {});
  assert.deepEqual(etatDepuisAdresse('?heures=35', EMBEDDED_OPCOS), { durationHours: 35, pedagogyCostTotal: null, pedagogyCostPerHour: null });
});
test('texte libre du formulaire sans JavaScript', () => {
  assert.deepEqual(etatDepuisAdresse('?entreprise=%20Brasserie%20du%20Quai%20', EMBEDDED_OPCOS), { companyName: 'Brasserie du Quai' });
  assert.deepEqual(etatDepuisAdresse('?entreprise=a', EMBEDDED_OPCOS), {});
});
test('adresses du lot A inchangées', () => {
  assert.equal(adresseDuSimulateur({ opco: 'akto' }), '/simulateur/?opco=akto');
  assert.equal(adresseDuSimulateur({}), '/simulateur/');
});
```

Dans `entreprise.test.ts` :

```ts
test('rechercheAuDemarrage : le texte transmis lance la recherche, une seule fois et en mode recherche', () => {
  assert.equal(rechercheAuDemarrage({ companyName: '000000000', sirenNumber: null, opcoKnown: null }), '000000000');
  assert.equal(rechercheAuDemarrage({ companyName: 'x', sirenNumber: null, opcoKnown: null }), null); // moins de 2 caractères
  assert.equal(rechercheAuDemarrage({ companyName: 'Brasserie', sirenNumber: '000000000', opcoKnown: null }), null);
  assert.equal(rechercheAuDemarrage({ companyName: 'Brasserie', sirenNumber: null, opcoKnown: true }), null);
});
```

- [ ] **Step 2 : lancer** `node --import tsx --test apps/web/tests/adresse-simulateur.test.ts apps/web/tests/entreprise.test.ts` : échecs attendus.

- [ ] **Step 3 : implémenter** les deux fonctions de `adresse-simulateur.ts` et `rechercheAuDemarrage` (seuil : `requeteRecherche(texte).length >= 2`, comme `useSirenLookup`). Dans `StepIdentification.tsx`, un `useEffect` sans dépendance changeante qui appelle `search(texte)` quand `rechercheAuDemarrage(state)` rend un texte (une `ref` empêche un second appel). Mettre à jour le commentaire de `etatDeDepart` dans `hooks/useWizard.ts` (les paramètres lus).

- [ ] **Step 4 : relancer les tests**, puis `npm run test:web` : tout passe.

- [ ] **Step 5 : commit** : `site : le simulateur reprend IDCC, entreprise, durée, coût et type transmis par l'adresse`.

---

### Task 3 : le calcul du montant express

**Files :**
- Create : `apps/web/src/lib/montant-express.ts`
- Test : `apps/web/tests/montant-express.test.ts`

**Interfaces :**
- Consumes : `LectureSiro` (tâche 1) ; `adresseDuSimulateur` (tâche 2) ; de `@opco/core` : `calculateFunding`, `createInitialWizardState`, `resoudreOpco`, `resolveVarianteBranche`, `applyVarianteBranche`, `EMBEDDED_OPCOS`, `EMBEDDED_IDCC`, `EMBEDDED_NAF`, `titreConvention` ; du site : `entreeDeResolution` et `texteDuResolveur` (`lib/entreprise.ts`), `coutsDeFormation` (`lib/parcours.ts`), `anneeDuBareme`, `enAttenteDuBaremeSuivant`, `cheminDeLaBranche`, `dateDeLaValeur` (`lib/baremes.ts`), `dateFr` (`lib/format.ts`).
- Produces :

```ts
export type TypeDeFormation = 'transverse' | 'metier';
export interface SaisieMontantExpress {
  entreprise: EntrepriseInfo | null; // choisie dans les suggestions
  idcc: string | null;               // mode « Je connais ma convention collective »
  siro: LectureSiro | null;          // null : la table n'a pas été interrogée
  heures: number;                    // > 0, validé par l'encart
  cout: number;                      // > 0, HT, validé par l'encart
  type: TypeDeFormation;
}
export type Repli = 'injoignable' | 'sans-reponse' | null; // table en erreur | absente, anomalie ou OPCO inconnu
export type Identification =
  | { statut: 'retenu'; opcoSlug: string; idcc: string | null; certitude: CertitudeOpco; origine: 'table-siret-opco' | 'convention'; repli: Repli; libelle: string }
  | { statut: 'divergent'; proprietaire: string; gestion: string }   // noms affichables des deux OPCO
  | { statut: 'inconnu'; motif: string; repli: Repli };
export function identifierOpco(s: Pick<SaisieMontantExpress, 'entreprise' | 'idcc' | 'siro'>): Identification;
export function typeDistingue(id: Identification): boolean;
export function libelleDeConvention(idcc: string): string | null; // « Hôtels, cafés, restaurants (HCR) · AKTO », null si inconnu
export type IssueMontantExpress =
  | {
      type: 'montant';
      opco: { slug: string; nom: string };
      branche: string | null;
      cheminBareme: string;                // page de la branche, sinon /opco/<slug>/
      certitude: string;                   // phrase sous le nom de l'OPCO
      cout: number; heures: number;
      plafondHoraire: number | null;       // affiché seulement s'il explique le montant
      pedagogie: { finance: number; reste: number; confiance: Confidence };
      salaires: number | null;             // > 0 seulement
      fraisAnnexesPrevus: boolean;
      source: { url: string; date: string | null };
      annee: number; enAttente: boolean;   // « barème 2026, en attente de la publication 2027 »
      hypotheses: string;
      adresseSimulateur: string;
    }
  | {
      type: 'sans-montant';
      raison: 'divergent' | 'inconnu' | 'sans-bareme' | 'pdc-ferme' | 'aucune-prise-en-charge';
      titre: string; message: string;
      opco: { slug: string; nom: string } | null;
      branche: string | null;
      certitude: string | null;
      adresseSimulateur: string;
      ficheOpco: string | null;            // /opco/<slug>/
    };
export function montantExpress(s: SaisieMontantExpress, aujourdhui: Date): IssueMontantExpress;
```

Règles (dans cet ordre) :
1. **Identification** : `siro.statut === 'trouve'` avec `proprietaire` et `gestion` non nuls et différents : `divergent`. `trouve` avec `proprietaire` : `retenu`, certitude `confirme`, origine `table-siret-opco`, IDCC de la table. Sinon `repli` (`injoignable` pour `erreur` ; `sans-reponse` pour `absent`, une ligne sans propriétaire ou un nom inconnu ; `null` si la table n'a pas été interrogée), puis `resoudreOpco` : mode IDCC avec `{ idccs: [idcc] }`, entreprise avec `entreeDeResolution(entreprise)` et `EMBEDDED_NAF`. `opcoSlug` null : `inconnu`, motif `texteDuResolveur(resolution.motif)`.
2. **État du calcul** : `createInitialWizardState()` plus `projetType: 'formation_salarie'`, `opcoKnown: true`, `selectedOpcoSlug`, `detectedIdcc` et `idccEtablissements` (l'IDCC retenu, sinon ceux de l'entreprise), `companySize: entreprise?.tailleSuggeree ?? 'less_11'`, `contractType: 'cdi'`, `formationType` (`metier` : `'certification'`, sinon `'non_certifiante'`), `...coutsDeFormation(cout, heures)`. Un seul appel à `calculateFunding`.
3. **Sans montant** : `divergent` ; `inconnu` ; `result.pdcFerme` (`pdc-ferme`) ; ligne `pedagogie` en `depends_on_branche` (`sans-bareme`) ; ligne `pedagogie` à 0 € (`aucune-prise-en-charge`, message tiré de l'alerte `fonds_epuises` s'il y en a une).
4. **Montant** : `reste = Math.max(0, ligne.remainder) + 0` (jamais `-0`) ; `salaires` = ligne `salaires` si > 0 ; `fraisAnnexesPrevus` : barème appliqué (variante comprise) avec `frais_annexes_pourcentage`, `frais_transport`, `frais_hebergement` ou `frais_restauration` de valeur > 0 ; `plafondHoraire` = `plafonds_par_taille` de la taille, sinon `cout_horaire_metier` (type métier) ou `cout_horaire_inter`, gardé seulement si `Math.min(cout, plafond * heures)` arrondi au centime égale `ligne.fundedAmount` ; source = `ligne.sourceUrl`, date = `dateDeLaValeur` du champ horaire si son `source_url` est celui de la ligne, sinon celle de la variante (`dateDeLaNote`) ou `derniere_verification`.
5. **Hypothèses** (une phrase) : taille (« entreprise de moins de 11 salariés (tranche INSEE) », ou « effectif inconnu : calcul fait pour moins de 11 salariés »), « 1 salarié formé », type, « en présentiel, sans frais de déplacement ». Toujours suivie de « L'OPCO décide après étude de la demande. »
6. **`adresseSimulateur`** : mode IDCC `{ idcc }` ; entreprise `{ siren: siret saisi ou SIREN }` ; plus `heures`, `cout`, `type`. Jamais `opco` avec `siren` (le simulateur passerait en mode « OPCO connu »).

- [ ] **Step 1 : tests qui échouent** (valeurs réelles, calculées par `calculateFunding` le 30/11/2026)

```ts
const HCR = { entreprise: null, idcc: '1979', siro: null, heures: 35, cout: 2100 } as const;
test('AKTO HCR, 35 h, 2 100 € HT, transverse : 875 € pris en charge, 1 225 € à charge, 490 € de salaires', () => {
  const r = montantExpress({ ...HCR, type: 'transverse' }, new Date('2026-12-01'));
  assert.equal(r.type, 'montant');
  assert.equal(r.opco.slug, 'akto');
  assert.equal(r.branche, 'Hôtels, cafés, restaurants (HCR)');
  assert.deepEqual(r.pedagogie, { finance: 875, reste: 1225, confiance: 'exact' });
  assert.equal(r.salaires, 490);
  assert.equal(r.plafondHoraire, 25);
  assert.equal(r.cheminBareme, '/opco/akto/hcr/');
  assert.equal(r.source.url, 'https://www.akto.fr/regles-de-prise-en-charge-hotels-cafes-restaurants/');
  assert.equal(r.source.date, '2026-10-05');
  assert.equal(r.annee, 2026); assert.equal(r.enAttente, false);
  assert.match(r.hypotheses, /effectif inconnu/);
  assert.equal(r.adresseSimulateur, '/simulateur/?idcc=1979&heures=35&cout=2100&type=transverse');
});
test('même cas, métier : plafond 24 €/h, 840 € pris en charge', () => { /* finance 840, reste 1260 */ });
test('coût sous le plafond : reste à charge à 0, jamais négatif ni -0', () => {
  const r = montantExpress({ ...HCR, cout: 500, type: 'transverse' }, new Date());
  assert.ok(r.type === 'montant' && Object.is(r.pedagogie.reste, 0) && r.pedagogie.finance === 500);
});
test('Table SIRET-OPCO : elle l’emporte sur la convention et confirme', () => {
  const id = identifierOpco({ entreprise: null, idcc: '1979', siro: { statut: 'trouve', idcc: '2596', proprietaire: 'opco-ep', gestion: null } });
  assert.deepEqual([id.statut, id.statut === 'retenu' && id.opcoSlug, id.statut === 'retenu' && id.certitude], ['retenu', 'opco-ep', 'confirme']);
});
test('colonnes différentes : aucun montant', () => {
  const r = montantExpress({ ...HCR, siro: { statut: 'trouve', idcc: '1486', proprietaire: 'atlas', gestion: 'akto' }, type: 'transverse' }, new Date());
  assert.deepEqual([r.type, r.type === 'sans-montant' && r.raison], ['sans-montant', 'divergent']);
});
test('table injoignable, absente ou en anomalie : repli sur la convention, signalé', () => {
  for (const [siro, repli] of [[{ statut: 'erreur' }, 'injoignable'], [{ statut: 'absent' }, 'sans-reponse'],
    [{ statut: 'trouve', idcc: null, proprietaire: null, gestion: null }, 'sans-reponse']] as const) {
    const id = identifierOpco({ entreprise: null, idcc: '1979', siro });
    assert.ok(id.statut === 'retenu' && id.opcoSlug === 'akto' && id.certitude === 'fiable' && id.repli === repli);
  }
});
test('Atlas BETIC (IDCC 1486) : pas de plafond publié, pas de montant', () => { /* raison 'sans-bareme' */ });
test('50 salariés et plus : pas de montant, règle des 50 salariés', () => {
  // une entreprise lue par parseResultatRechercheEntreprises dans tests/fixtures/recherche-entreprises.json,
  // tailleSuggeree forcée à '50_299', avec idcc '1979' : raison 'pdc-ferme'
});
test('enveloppe épuisée (AKTO, IDCC 0573) : pas de montant, alerte citée', () => {
  const r = montantExpress({ ...HCR, idcc: '0573', type: 'transverse' }, new Date());
  assert.ok(r.type === 'sans-montant' && r.raison === 'aucune-prise-en-charge' && /épuisée/.test(r.message));
});
test('IDCC 9999 : OPCO inconnu', () => { /* raison 'inconnu', opco null */ });
test('janvier 2027 : barème 2026 en attente du suivant', () => {
  const r = montantExpress({ ...HCR, type: 'transverse' }, new Date('2027-01-15'));
  assert.ok(r.type === 'montant' && r.enAttente);
});
test('typeDistingue : HCR distingue (25 et 24 €/h), Coiffure (OPCO EP, IDCC 2596) selon ses données', () => { /* … */ });
test('aucun montant écrit en dur : le module n’a pas de littéral en euros', () => {
  assert.doesNotMatch(readFileSync(new URL('../src/lib/montant-express.ts', import.meta.url), 'utf8'), /\d\s?€/);
});
```

- [ ] **Step 2 : lancer** `node --import tsx --test apps/web/tests/montant-express.test.ts` : échec attendu.
- [ ] **Step 3 : implémenter** `lib/montant-express.ts` selon les règles 1 à 6. Textes des cas sans montant (ton du site) :
  - `divergent` : titre « Deux OPCO pour cet établissement » ; message « La Table SIRET-OPCO rattache cet établissement à {propriétaire}, et confie la gestion de ses demandes à {gestion} (cas des établissements d'outre-mer). Nous ne donnons pas de montant express dans ce cas. »
  - `inconnu` : titre « OPCO non identifié » ; message : le motif du résolveur.
  - `sans-bareme` : titre « Pas de plafond horaire publié » ; message « {OPCO} ne publie pas de coût horaire pour cette situation : nous ne chiffrons pas plutôt que d'inventer un montant. »
  - `pdc-ferme` : titre « 50 salariés et plus » ; message : premier avertissement du moteur (`texteMoteur`).
  - `aucune-prise-en-charge` : titre « Aucune prise en charge sur ce barème » ; message tiré de l'alerte `fonds_epuises` (« {OPCO} signale que l'enveloppe de la branche « {branche} » est épuisée (vérifié le {date}). »), sinon « {OPCO} ne prend rien en charge sur ce barème pour cette situation. »
- [ ] **Step 4 : relancer** les tests du fichier, puis `npm run test:web` : tout passe.
- [ ] **Step 5 : commit** : `site : calcul du montant express (calculateFunding, Table SIRET-OPCO, repli sur la convention)`.

---

### Task 4 : l'encart dans le hero

**Files :**
- Create : `apps/web/src/components/accueil/MontantExpress.tsx` (`'use client'`)
- Create : `apps/web/src/lib/encart-express.ts` (fonctions pures de l'encart, sans valeur de `@opco/core`)
- Modify : `apps/web/src/app/page.tsx` (hero : `PlanDeFinancement` et `LigneMontant` retirés, `<MontantExpress />` à leur place ; importations devenues inutiles retirées)
- Modify : `apps/web/tests/modules.test.ts`, `apps/web/tests/surlignage.test.ts`
- Test : `apps/web/tests/encart-express.test.ts`

**Interfaces :**
- Consumes : `useSirenLookup` ; `interrogerTableSiretOpco`, `LectureSiro` (tâche 1) ; `lireNombre` (`lib/saisie.ts`) ; `requeteRecherche`, `numeroLisible` (`lib/recherche.ts`) ; `formatEuro`, `dateFr` (`lib/format.ts`) ; `Button`, `CHAMP` et `ZoneErreur` (`components/ui/Champ.tsx`), `ConfidenceBadge`, `Callout`, `Etiquette` ; par `import()` seulement : `lib/montant-express.ts` (tâche 3).
- Produces :
  - `siretAInterroger(saisie: string, entreprise: EntrepriseInfo): string | null` : la saisie réduite à 14 chiffres si elle appartient à l'entreprise (siège ou un de ses `etablissements`), sinon `entreprise.siege.siret`, sinon null.
  - `idccSaisi(saisie: string): string | null` : 1 à 4 chiffres complétés à 4 (`'1979'`, `'573'` donne `'0573'`), sinon null.
  - `MontantExpress(): JSX.Element` (sans prop).

Comportement :
- Un `<form action="/simulateur/" method="get">` : champs `entreprise` (ou `idcc` en mode convention), `heures`, `cout`, `type`. Avec JavaScript, `onSubmit` empêche l'envoi et calcule.
- Au premier focus dans l'encart : `import('@/lib/montant-express')` gardé dans une `ref` (préchargement).
- Choix d'une suggestion (même liste de boutons que l'étape Entreprise du simulateur, aucune autre forme) : l'entreprise est retenue (carte avec « Changer »), la Table SIRET-OPCO est interrogée (`AbortController`, annulé à chaque changement), puis `identifierOpco` décide si le choix « Transverse / Métier (CQP, certification) » s'affiche (`typeDistingue`). En mode IDCC, `libelleDeConvention` s'affiche sous le champ dès 4 chiffres.
- Erreurs : `lireNombre(heures, { min: 1, max: 10000 })`, `lireNombre(cout, { decimal: true, euros: true, min: 1, max: 10000000 })` ; entreprise non choisie : « Choisissez votre entreprise dans la liste, ou saisissez votre convention collective. » ; `ZoneErreur` sous chaque champ.
- Résultat dans la même feuille, sous un filet encre, région `aria-live="polite"` ; son titre (masqué visuellement, `tabIndex={-1}`) reçoit le focus. « Modifier » rend les champs, valeurs gardées. Un seul `.montant-cle` (frais pédagogiques). « Affiner dans le simulateur » : `Button` `primary`, `href={issue.adresseSimulateur}`. Bouton de calcul : `variant="secondary"`.
- Mise en page et textes : ceux de la maquette validée, avec deux écarts annoncés : pas de formule sous « Salaires » (le taux horaire n'est pas exposé par le moteur) ; les suggestions se parcourent comme dans le simulateur (Tab), pas aux flèches.
- Mouvement : `.apparition` sur la feuille (délai 120 ms, comme l'ancienne feuille) ; rien d'autre ne s'anime. Aucun état masqué hors `html[data-mouvement]`.

- [ ] **Step 1 : tests qui échouent**

`encart-express.test.ts` : `siretAInterroger` (entreprise de la fixture `tests/fixtures/recherche-entreprises.json` qui a des établissements, par exemple le SIREN 383474814 ; saisie du SIRET d'un de ses établissements, avec des espaces : ce SIRET ; saisie d'un nom : SIRET du siège ; siège sans SIRET : null) ; `idccSaisi` (`'1979'`, `' 573 '`, `'12345'` donne null, `'abc'` donne null).

`modules.test.ts`, nouveau `describe` :

```ts
const VALEURS_LOURDES = /\b(calculateFunding|EMBEDDED_OPCOS|EMBEDDED_IDCC|EMBEDDED_NAF|EMBEDDED_AIDES|resoudreOpco|resolveIdccToOpco)\b/;
const importeUneValeurLourde = (chemin: string) =>
  importationsStatiques(TEXTES.get(chemin) ?? '').some(({ source, clause }) => source === '@opco/core' && VALEURS_LOURDES.test(clause));
test("l'encart de l'accueil n'atteint ni le calcul ni les données : chargés par import()", () => {
  const { atteints, nonResolues } = lotStatique('components/accueil/MontantExpress.tsx');
  assert.deepEqual(nonResolues, []);
  for (const c of ['lib/montant-express.ts', 'lib/baremes.ts', 'lib/adresse-simulateur.ts', 'lib/resultats.ts']) assert.equal(atteints.has(c), false, c);
  assert.deepEqual([...atteints].filter(importeUneValeurLourde), []);
  assert.match(TEXTES.get('components/accueil/MontantExpress.tsx') ?? '', /import\(\s*['"]@\/lib\/montant-express['"]\s*\)/);
});
test('témoin : lib/montant-express.ts importe le calcul', () => {
  assert.ok(importeUneValeurLourde('lib/montant-express.ts'));
});
```

`surlignage.test.ts` : le test de l'accueil devient « l'accueil n'a qu'un montant surligné (la prise en charge du montant express) » : `app/page.tsx` n'a aucun `montant-cle`, `components/accueil/MontantExpress.tsx` en a exactement un.

- [ ] **Step 2 : lancer** `node --import tsx --test apps/web/tests/encart-express.test.ts apps/web/tests/modules.test.ts apps/web/tests/surlignage.test.ts` : échecs attendus.
- [ ] **Step 3 : implémenter** `lib/encart-express.ts`, `MontantExpress.tsx`, puis le hero de `page.tsx` (la feuille garde `mx-auto w-full max-w-[30rem] lg:mr-0`).
- [ ] **Step 4 : relancer** les trois fichiers de tests, puis `npm run test:web`, `npx tsc --noEmit` (dans `apps/web`) et `npm run lint --workspace web` : tout passe.
- [ ] **Step 5 : commit** : `site : montant express dans le hero de l'accueil (lot B)`.

---

### Task 5 : textes, mentions et guide de design

**Files :**
- Modify : `apps/web/src/app/mentions-legales/page.tsx` (paragraphe sur les appels du navigateur, près de « Recherche d'entreprise »)
- Modify : `apps/web/DESIGN.md`
- Test : `apps/web/tests/mentions.test.ts`

- [ ] **Step 1 : test qui échoue** dans `mentions.test.ts` : la page des mentions cite `tabular-api.data.gouv.fr` et dit que seul le SIRET y est envoyé.
- [ ] **Step 2 : lancer** `node --import tsx --test apps/web/tests/mentions.test.ts` : échec attendu.
- [ ] **Step 3 : écrire** le paragraphe : « **Montant express.** Quand vous choisissez une entreprise dans l'encart de l'accueil, votre navigateur envoie son numéro SIRET à l'API tabulaire de data.gouv.fr (direction interministérielle du numérique), qui renvoie la ligne de la Table SIRET-OPCO de France compétences. Rien d'autre n'est envoyé ; le calcul se fait dans votre navigateur. » Dans `DESIGN.md` : section 2 (« un seul montant surligné par écran : sur l'accueil, la prise en charge du montant express ») ; section 5, « Plan de financement » remplacé par « Montant express (accueil, `components/accueil/MontantExpress.tsx`) » (feuille, champs, résultat, chargement à la demande, cas sans montant) ; « Vignettes des étapes » : l'exemple n'est plus repris du haut de page ; tableau des classes : `.feuille-vivante` n'a plus d'emploi sur l'accueil (le retirer de la ligne, garder la classe si un autre composant l'emploie, sinon la noter en dette, section 13).
- [ ] **Step 4 : relancer** le test, puis `npm run check:charte` et `npm run check:tirets` : au vert.
- [ ] **Step 5 : commit** : `site : mentions et guide de design du montant express`, avec la maquette (`docs/superpowers/maquettes/2026-11-30-montant-express.html`) et ce plan.

---

### Task 6 : vérification complète, comme la CI

- [ ] **Step 1 : la suite de la CI**, depuis la racine du worktree :

```powershell
npm run typecheck --workspace @opco/core
cd apps/web; npx tsc --noEmit; cd ../..
npm run lint --workspace web
npm run check:charte
node scripts/check-charte-sfg.mjs --self-test
npm run check:tirets
npm run test:web
npm test --workspace @opco/core
npm run build --workspace web
```

Attendu : tout au vert, `apps/web/out/index.html` produit.

- [ ] **Step 2 : le lot initial de l'accueil, après build** : lister les scripts que cite `apps/web/out/index.html` et y chercher `L. 6332-17` (texte de `calculator.ts`) et `Hôtels, cafés, restaurants` (données). Attendu : aucun des deux. Si les données y figurent par une autre voie (`useSirenLookup`, déjà dans le simulateur), le noter dans le rapport sans le corriger dans ce lot.
- [ ] **Step 3 : contrôle dans le navigateur** (serveur statique « site-statique » sur `apps/web/out` du worktree, port libre) à 320, 768 et 1 280 px : saisie d'un SIREN réel, choix, calcul ; mode IDCC 1979 ; SIRET divergent de la table (`91930271100016`, ATLAS et AKTO, données publiques) ; SIRET présent (`10495579400011`, OPCO EP) ; coupure réseau simulée (repli signalé) ; « Affiner dans le simulateur » ouvre le simulateur avec durée, coût et recherche lancée ; formulaire sans JavaScript ; clavier seul ; `prefers-reduced-motion`. `document.documentElement.scrollWidth` égal à la largeur de la fenêtre. Console sans erreur ; requêtes vers `recherche-entreprises.api.gouv.fr` et `tabular-api.data.gouv.fr` seulement.
- [ ] **Step 4 : captures** à 375 et 1 280 px pour l'utilisateur.
- [ ] **Step 5 : rapport** à l'utilisateur. Rien n'est poussé : push, PR, fusion et dépôt Hostinger attendent son accord.
