# Offre « conseil » et référentiel des barèmes OPCO : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Retirer du site toute promesse de montage de dossier (lot 0), puis publier un référentiel des barèmes OPCO 2026 : page comparative, 36 pages de branche, échéances, changements, CSV ouvert (lot A).

**Architecture:** Toute la logique vit dans un nouveau module pur `apps/web/src/lib/baremes.ts` (testé par `node:test`), qui s'appuie sur `lib/fiche.ts` pour la mise en forme des montants ; les pages Next.js (export statique) ne font qu'afficher. Le cœur `@opco/core` ne gagne qu'un fichier de données `changements.json` et son schéma ; `calculator.ts` et les schémas existants ne changent pas.

**Tech Stack:** Next.js 16 (export statique, `trailingSlash`), React 19, TypeScript, Tailwind 4, Zod (cœur), vitest (cœur), `node --import tsx --test` (site).

**Spec:** `docs/superpowers/specs/2026-11-30-referentiel-baremes-design.md` (validé le 30/11/2026). Le lot B (montant express) aura son propre plan après la mise en ligne du lot A.

## Global Constraints

- Identité financementopco (`apps/web/DESIGN.md`) : papier, encre, bleu de Prusse, surligneur sur un seul montant par écran au plus, Newsreader, Instrument Sans, DM Mono, filets et tableaux plutôt que cartes, aucune ombre ni dégradé.
- Jamais de tiret cadratin ni d'émoji ; ton direct ; `npm run check:charte` et `npm run check:tirets` passent.
- Aucun montant, plafond ou date qui ne vienne pas de `packages/core/data/opcos/*.json` ; jamais d'appel à `api.francecompetences.fr`.
- `packages/core/src/schema.ts` (schémas existants) et `packages/core/src/calculator.ts` ne sont pas modifiés ; seul un schéma nouveau pour `changements.json` s'ajoute.
- Aucune animation en boucle, scènes de moins de 5 s, rien de masqué sans JavaScript (`DESIGN.md` section 7).
- WCAG 2.2 AA ; tableaux avec `<th scope>` ; lisible à 320 px sans défilement horizontal.
- Le site ne monte ni ne dépose de dossier : aucun texte ne le laisse entendre (la phrase de `/a-propos/` sur SFG Développement reste, elle décrit l'entreprise).
- CSV et `Dataset` sous Licence Ouverte 2.0 d'Etalab (`https://www.etalab.gouv.fr/licence-ouverte-open-licence/`).
- Pas de commit sur `main`. Push, pull request, fusion et dépôt en ligne : seulement sur accord explicite de l'utilisateur, à chaque fois.
- Ne pas lancer `npm ci` ; ne pas lancer le build et un serveur de développement en même temps dans le même arbre.

## Review Focus

1. Une case du tableau dont la valeur vaut `null` ou `depends_on_branche` affiche « non publié » ou « Selon branche », jamais « 0 € », « null » ni une case vide sans explication (test en tâche 3).
2. Une note sans mention « vérifié le », ou avec plusieurs dates, donne la date la plus récente ; sans aucune date, la date de l'OPCO ; sans rien, aucune date affichée, jamais « Invalid Date » (tests en tâche 2).
3. Une adresse du simulateur avec un OPCO inconnu, une branche d'un autre OPCO ou des paramètres vides est ignorée : le simulateur démarre comme aujourd'hui (tests en tâche 6).
4. Un champ du CSV contenant `;`, des guillemets droits, des « » ou un retour à la ligne reste dans sa colonne ; Excel lit les accents (BOM) (tests en tâche 8).
5. La branche Bâtiment (76 IDCC) et les branches à un seul IDCC ont le même gabarit de titre, sans numéro ; la liste des IDCC se replie comme sur les fiches OPCO (`idccRepliees`, au-delà de six : choix du plan, la conception disait dix, on garde la règle déjà en place) (tests en tâche 4).

---

## Lot 0 : branche `feature/offre-conseil` (depuis `main`)

### Task 1: Remettre l'offre en accord avec la réalité

**Files:**
- Modify: `apps/web/src/app/page.tsx:499-538` (section `#accompagnement`)
- Modify: `apps/web/src/app/contact/page.tsx:35,57`
- Modify: `apps/web/src/lib/contact.ts:12-30` (`SUJETS`, `LIBELLES_DES_SUJETS`)
- Create: `apps/web/tests/offre.test.ts`
- Add to the branch: `docs/superpowers/specs/2026-11-30-referentiel-baremes-design.md`, `docs/superpowers/plans/2026-11-30-referentiel-baremes.md`

**Interfaces:**
- Produces: `SUJETS[0] === 'Vérifier un montant ou un financement OPCO'`, libellé court `'Financement OPCO'` (inchangé).

- [ ] **Step 1: Créer la branche**

Run: `git switch -c feature/offre-conseil main`
Expected: `Switched to a new branch 'feature/offre-conseil'`

- [ ] **Step 2: Write the failing test** `apps/web/tests/offre.test.ts`

```ts
test('aucun texte du site ne promet de monter ou déposer un dossier', () => {
  // Parcourt src/ (.ts, .tsx) sauf app/a-propos/page.tsx (la phrase décrit SFG Développement, pas le site).
  const motif = /monter (?:votre|un|le|vos) dossier|dossier[^.]{0,40}à monter|constitue la demande|Accompagnement assuré par/i;
  assert.deepEqual(fichiersQuiContiennent(motif), []);
});
test('le premier sujet du formulaire parle de vérifier un financement', () => {
  assert.equal(SUJETS[0], 'Vérifier un montant ou un financement OPCO');
  assert.equal(LIBELLES_DES_SUJETS[SUJETS[0]], 'Financement OPCO');
});
```

`fichiersQuiContiennent` : même parcours de `src/` que `tests/modules.test.ts` (`sources()`), renvoie les chemins relatifs.

- [ ] **Step 3: Run test to verify it fails**

Run: `npm run test:web -- --test-name-pattern="dossier|sujet"` (ou `node --import tsx --test apps/web/tests/offre.test.ts`)
Expected: FAIL, chemins `app/page.tsx`, `app/contact/page.tsx`, `lib/contact.ts` listés.

- [ ] **Step 4: Corriger les textes**

Exacts (règles de rédaction, espaces insécables comme dans le fichier) :
- Accueil : repère `06 · Conseil`, titre `Un conseil sur votre financement`. Chapeau : « Le simulateur et les fiches des OPCO couvrent la plupart des situations. Pour un cas particulier, écrivez-nous : un conseiller formation vous répond par e-mail sous 48 h ouvrées. La demande de prise en charge, elle, se dépose par l'entreprise sur le portail de son OPCO. » Bouton `Poser une question` vers `/contact/`. Le reste de la section (liste des formations, mention Qualiopi) ne change pas, sauf « Accompagnement assuré par » qui devient « Conseils assurés par ».
- Contact, ligne 35-36 : « Un doute sur votre OPCO, un montant à vérifier, un besoin de formation pour vos équipes : décrivez votre situation, un conseiller formation vous répond sous 48 h ouvrées. » Ligne 57 : « Conseils assurés par SFG Développement, organisme de formation certifié Qualiopi. »
- `lib/contact.ts` : premier sujet `'Vérifier un montant ou un financement OPCO'` (clé correspondante dans `LIBELLES_DES_SUJETS`).
- Relire `app/llms.txt/route.ts`, `lib/donnees-structurees.ts`, `lib/metadonnees.ts` : rien à changer si le test passe ; sinon même correction.

- [ ] **Step 5: Run all site tests**

Run: `npm run test:web && npm run check:charte && npm run check:tirets`
Expected: PASS (adapter `tests/contact.test.ts` si une assertion cite l'ancien sujet).

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/app/page.tsx apps/web/src/app/contact/page.tsx apps/web/src/lib/contact.ts apps/web/tests/offre.test.ts docs/superpowers/specs/2026-11-30-referentiel-baremes-design.md docs/superpowers/plans/2026-11-30-referentiel-baremes.md
git commit -m "site : l'offre dit ce qu'elle est (conseils par e-mail, pas de montage de dossier)"
```

- [ ] **Step 7: Build, contrôle visuel, puis arrêt**

Run: `npm run build --workspace web`. Contrôler l'accueil et `/contact/` à 320, 768 et 1 280 px dans le panneau navigateur. **S'arrêter** : demander à l'utilisateur s'il veut pousser, ouvrir la PR, fusionner et déposer ce lot seul (archive `financementOPCO-hostinger-2026-11-30.zip`, procédure de `docs/deploiement-site.md`).

---

## Lot A : branche `feature/referentiel-baremes` (depuis `feature/offre-conseil`)

Run d'abord : `git switch -c feature/referentiel-baremes feature/offre-conseil`

### Task 2: Dates de vérification et année des barèmes

**Files:**
- Create: `apps/web/src/lib/baremes.ts`
- Test: `apps/web/tests/baremes.test.ts`

**Interfaces:**
- Produces:
  - `dateDeLaNote(note: string | undefined): string | null` : date ISO la plus récente citée dans la mention finale « (vérifié le … ; relu le … ) » ; accepte `AAAA-MM-JJ` et `JJ/MM/AAAA`.
  - `dateDeLaValeur(valeur: { note?: string } | null | undefined, opco: Pick<OpcoData, 'derniere_verification'>): string | null` : `dateDeLaNote`, sinon `opco.derniere_verification ?? null`.
  - `ANNEE_DES_BAREMES: Readonly<Record<string, number>>` : 2026 pour les 11 slugs (mis à jour par la veille).
  - `anneeDuBareme(slug: string): number`.
  - `enAttenteDuBaremeSuivant(slug: string, aujourdhui: Date): boolean` : vrai si l'année de `aujourdhui` dépasse `anneeDuBareme(slug)` (évalué au build).

- [ ] **Step 1: Write the failing tests**

```ts
test('dateDeLaNote prend la plus récente', () => {
  assert.equal(dateDeLaNote('Extrait. (vérifié le 2026-10-05 ; relu le 2026-11-27).'), '2026-11-27');
  assert.equal(dateDeLaNote('Plafond (relu en ligne le 19/11/2026)'), '2026-11-19');
  assert.equal(dateDeLaNote('Sans mention.'), null);
  assert.equal(dateDeLaNote(undefined), null);
});
test('dateDeLaValeur se replie sur la date de l’OPCO, puis sur rien', () => {
  assert.equal(dateDeLaValeur({ note: 'x' }, { derniere_verification: '2026-10-05' }), '2026-10-05');
  assert.equal(dateDeLaValeur(null, {}), null);
});
test('chaque OPCO a une année de barème', () => {
  for (const o of EMBEDDED_OPCOS) assert.equal(anneeDuBareme(o.slug), 2026);
  assert.equal(enAttenteDuBaremeSuivant('akto', new Date('2026-12-31')), false);
  assert.equal(enAttenteDuBaremeSuivant('akto', new Date('2027-01-02')), true);
});
```

- [ ] **Step 2: Run to verify failure** : `node --import tsx --test apps/web/tests/baremes.test.ts` → FAIL (module absent).
- [ ] **Step 3: Implement** in `lib/baremes.ts` (réutiliser l'expression `MENTION_DE_VERIFICATION` de `lib/format.ts` en l'exportant plutôt que de la recopier ; `lib/baremes.ts` peut importer `lib/format.ts`).
- [ ] **Step 4: Run** → PASS, puis `npm run test:web` → PASS.
- [ ] **Step 5: Commit** : `git commit -m "site : dates de vérification par valeur et année des barèmes"`

### Task 3: Lignes du tableau comparatif

**Files:**
- Modify: `apps/web/src/lib/baremes.ts`
- Test: `apps/web/tests/baremes.test.ts`

**Interfaces:**
- Consumes: `lignesDuBareme`, `chiffresDeLaTaille`, `libelleValeurAbsente`, `trierParNom` (`lib/fiche.ts`) ; Task 2.
- Produces:
  - `type ColonneComparatif = 'cout_horaire_inter' | 'cout_horaire_intra' | 'cout_horaire_metier' | 'budget_annuel' | 'prise_en_charge_salaires' | 'frais_annexes' | 'delai_validation'`
  - `COLONNES_COMPARATIF: readonly { cle: ColonneComparatif; libelle: string }[]` (ordre du tableau).
  - `interface CaseComparatif { texte: string; confiance: Confidence | null; source: string | null; date: string | null }`
  - `interface LigneComparatif { slug: string; nom: string; annee: number; enAttente: boolean; verifieLe: string | null; source: string | null; cases: Record<ColonneComparatif, CaseComparatif> }`
  - `lignesDuComparatif(opcos: readonly OpcoData[], aujourdhui: Date): LigneComparatif[]` (triées par nom).

`budget_annuel` : `budget_annuel_max` si publié, sinon le texte « Selon la taille » quand `plafonds_par_taille` existe. `frais_annexes` : regroupe transport, hébergement, restauration et forfait en un texte court tiré de `lignesDuBareme`. `delai_validation` : `delai_validation` de l'OPCO. Une valeur `depends_on_branche` donne `texte: 'Selon branche'` ; une valeur absente, `libelleValeurAbsente(...)` (« non publié »).

- [ ] **Step 1: Write the failing tests**

```ts
test('11 lignes, une par OPCO, triées par nom', () => {
  const l = lignesDuComparatif(EMBEDDED_OPCOS, new Date('2026-12-01'));
  assert.equal(l.length, 11);
  assert.deepEqual(l.map((x) => x.nom), [...l.map((x) => x.nom)].sort((a, b) => a.localeCompare(b, 'fr')));
});
test('OPCO EP : coût inter « Selon branche », jamais 0 € ni null', () => {
  const ep = lignesDuComparatif(EMBEDDED_OPCOS, new Date('2026-12-01')).find((x) => x.slug === 'opco-ep')!;
  assert.equal(ep.cases.cout_horaire_inter.texte, 'Selon branche');
  for (const c of Object.values(ep.cases)) assert.doesNotMatch(c.texte, /^(0 €|null|undefined|)$/);
});
test('chaque case chiffrée a une source', () => {
  for (const l of lignesDuComparatif(EMBEDDED_OPCOS, new Date('2026-12-01')))
    for (const [cle, c] of Object.entries(l.cases)) if (cle !== 'delai_validation' && /\d/.test(c.texte)) assert.ok(c.source, `${l.slug} ${c.texte}`);
});
```

- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** : `git commit -m "site : lignes du tableau comparatif des barèmes"`

### Task 4: Branches publiées et échéances

**Files:**
- Modify: `apps/web/src/lib/baremes.ts`
- Test: `apps/web/tests/baremes.test.ts`

**Interfaces:**
- Produces:
  - `VARIANTES_SANS_PAGE: readonly string[] = ['akto-pdc-2026-epuise']`
  - `interface BranchePubliee { opco: OpcoData; variante: VarianteBranche; chemin: string /* /opco/<slug>/<id>/ */; titre: string /* « {branche_nom} : barème {opco.name} {annee} » */ }`
  - `branchesPubliees(opcos: readonly OpcoData[]): BranchePubliee[]` (ordre : OPCO par nom, puis ordre des données).
  - `avisSansPage(opcos): { opco: OpcoData; variante: VarianteBranche }[]` (les variantes de `VARIANTES_SANS_PAGE`).
  - `echeancesPubliees(opcos): { opco: OpcoData; alertes: AlerteOpco[] }[]` : alertes `type === 'echeance'`, groupes vides retirés, OPCO par nom.

- [ ] **Step 1: Write the failing tests**

```ts
test('36 pages de branche, aucune pour l’enveloppe AKTO épuisée', () => {
  const b = branchesPubliees(EMBEDDED_OPCOS);
  assert.equal(b.length, 36);
  assert.ok(!b.some((x) => VARIANTES_SANS_PAGE.includes(x.variante.id)));
  for (const id of VARIANTES_SANS_PAGE) assert.ok(EMBEDDED_OPCOS.some((o) => o.variantes_branche?.some((v) => v.id === id)));
  assert.equal(new Set(b.map((x) => x.chemin)).size, 36);
});
test('titre sans numéro d’IDCC, même pour le bâtiment', () => {
  const bat = branchesPubliees(EMBEDDED_OPCOS).find((x) => x.variante.id === 'batiment')!;
  assert.equal(bat.variante.idcc.length > 10, true);
  assert.doesNotMatch(bat.titre, /IDCC|\d{4}\)/);
  assert.match(bat.titre, /: barème Constructys 2026$/);
});
test('échéances : 5 au 30/11/2026, chez 4 OPCO', () => {
  const e = echeancesPubliees(EMBEDDED_OPCOS);
  assert.equal(e.length, 4);
  assert.equal(e.reduce((n, g) => n + g.alertes.length, 0), 5);
});
```

(Le test des 5 échéances est daté : la veille qui en retire ou en ajoute le met à jour.)

- [ ] **Step 2-4:** Run → FAIL, implement, Run → PASS.
- [ ] **Step 5: Commit** : `git commit -m "site : branches publiées et échéances des OPCO"`

### Task 5: Journal des changements décidés par les OPCO

**Files:**
- Create: `packages/core/data/changements.json`
- Create: `packages/core/src/changements.ts` (schéma Zod + type + export des données)
- Modify: `packages/core/src/index.ts` (une ligne `export * from './changements';`)
- Test: `packages/core/tests/changements.test.ts`

**Interfaces:**
- Produces (depuis `@opco/core`) :
  - `ChangementOpcoSchema` (Zod) : `{ date_effet: string /* AAAA-MM-JJ */; opco: string /* slug */; branche: string | null /* id de variante */; champ: string; avant: string; apres: string; source_url: string /* https */; extrait: string /* mot pour mot, 300 caractères au plus */ }`
  - `type ChangementOpco = z.infer<typeof ChangementOpcoSchema>`
  - `CHANGEMENTS_OPCO: ChangementOpco[]` (validés au chargement, triés par `date_effet` décroissante).

- [ ] **Step 1: Write the failing test** (vitest)

```ts
it('chaque changement est valide, pointe vers un OPCO et une branche existants', () => {
  for (const c of CHANGEMENTS_OPCO) {
    expect(ChangementOpcoSchema.safeParse(c).success).toBe(true);
    const o = EMBEDDED_OPCOS.find((x) => x.slug === c.opco);
    expect(o).toBeDefined();
    if (c.branche) expect(o!.variantes_branche?.some((v) => v.id === c.branche)).toBe(true);
  }
});
it('trié du plus récent au plus ancien', () => {
  const d = CHANGEMENTS_OPCO.map((c) => c.date_effet);
  expect(d).toEqual([...d].sort().reverse());
});
```

- [ ] **Step 2: Run** `npm test` → FAIL.
- [ ] **Step 3: Remplir `changements.json`** : lire `git log -p` des 17 commits qui touchent `packages/core/data/opcos/` depuis le 01/10/2026 ; ne garder que les changements de valeur chiffrée **décidés par un OPCO** dont la source publie une date d'effet (point de départ connu : AKTO, HCR, rémunération prise en charge à 14 €/h depuis le 21/10/2026, entré dans `ad7f5d5`). Recopier l'extrait et l'adresse depuis les données, ne rien inventer. Un tableau vide est un résultat valide. Lister dans le message de commit les commits écartés et pourquoi (correction, révérification, reformulation).
- [ ] **Step 4: Implement** `changements.ts` ; **Run** `npm test && npm run typecheck` → PASS.
- [ ] **Step 5: Commit** : `git commit -m "cœur : journal des changements de barèmes décidés par les OPCO"`

### Task 6: Ouvrir le simulateur sur un OPCO et une branche

**Files:**
- Create: `apps/web/src/lib/adresse-simulateur.ts`
- Modify: `apps/web/src/hooks/useWizard.ts` (appliquer une fois au montage)
- Test: `apps/web/tests/adresse-simulateur.test.ts`

**Interfaces:**
- Produces:
  - `adresseDuSimulateur(p: { opco: string; branche?: string }): string` → `/simulateur/?opco=<slug>&branche=<id>`
  - `etatDepuisAdresse(recherche: string, opcos: readonly OpcoData[]): Partial<WizardState>` : `{ opcoKnown: true, selectedOpcoSlug, selectedBrancheId }` si l'OPCO existe (et la branche lui appartient, sinon `selectedBrancheId` absent) ; `{}` sinon. (Le lot B ajoutera `siren`, `heures`, `cout`.)
- Choix du plan : le paramètre est la branche (`opco` + `branche`) plutôt que l'IDCC, parce que le mode « OPCO connu » du simulateur sait déjà présélectionner une branche ; l'effet voulu par la conception (branche prête) est le même.

- [ ] **Step 1: Write the failing tests**

```ts
test('OPCO et branche valides', () => {
  assert.deepEqual(etatDepuisAdresse('?opco=opco-ep&branche=coiffure', EMBEDDED_OPCOS),
    { opcoKnown: true, selectedOpcoSlug: 'opco-ep', selectedBrancheId: 'coiffure' });
});
test('branche d’un autre OPCO : OPCO seul', () => {
  assert.deepEqual(etatDepuisAdresse('?opco=akto&branche=coiffure', EMBEDDED_OPCOS),
    { opcoKnown: true, selectedOpcoSlug: 'akto' });
});
test('OPCO inconnu, vide ou absent : rien', () => {
  for (const r of ['?opco=inconnu', '?opco=', '', '?branche=coiffure']) assert.deepEqual(etatDepuisAdresse(r, EMBEDDED_OPCOS), {});
});
test('aller-retour', () => {
  assert.deepEqual(etatDepuisAdresse(new URL(adresseDuSimulateur({ opco: 'opco-ep', branche: 'coiffure' }), 'https://x').search, EMBEDDED_OPCOS).selectedBrancheId, 'coiffure');
});
```

- [ ] **Step 2-4:** Run → FAIL, implement, Run → PASS. Dans `useWizard`, un `useEffect` sans dépendance lit `window.location.search` et appelle `updateState(etatDepuisAdresse(...))` si l'objet n'est pas vide (pas de `useSearchParams`, qui demande un `Suspense` en export statique).
- [ ] **Step 5: Vérifier** que `tests/modules.test.ts` passe (le lot initial du simulateur ne doit pas embarquer le calcul).
- [ ] **Step 6: Commit** : `git commit -m "simulateur : ouverture sur un OPCO et une branche par l'adresse"`

### Task 7: Fichier CSV ouvert

**Files:**
- Modify: `apps/web/src/lib/baremes.ts`
- Create: `apps/web/src/app/baremes-opco/baremes-opco.csv/route.ts` (`dynamic = 'force-static'`, comme `app/llms.txt/route.ts`)
- Test: `apps/web/tests/baremes.test.ts`

**Interfaces:**
- Consumes: Tasks 3 et 4.
- Produces: `csvDesBaremes(opcos: readonly OpcoData[], aujourdhui: Date): string` ; adresse `/baremes-opco/baremes-opco.csv`, type `text/csv; charset=utf-8`.
- Choix du plan : nom de fichier sans année (adresse stable pour les citations), l'année est une colonne. Colonnes : `opco;branche;idcc;annee;` puis les libellés de `COLONNES_COMPARATIF`, puis `source_url;verifie_le`. Une ligne par OPCO (`branche` vide), puis une par branche publiée (`idcc` séparés par des espaces).

- [ ] **Step 1: Write the failing tests**

```ts
test('BOM, séparateur point-virgule, 1 + 11 + 36 lignes', () => {
  const csv = csvDesBaremes(EMBEDDED_OPCOS, new Date('2026-12-01'));
  assert.equal(csv.charCodeAt(0), 0xfeff);
  assert.equal(csv.trimEnd().split('\r\n').length, 48);
  assert.match(csv.split('\r\n')[0], /^﻿opco;branche;idcc;annee;/);
});
test('les champs à ; « » ou guillemets sont entre guillemets doublés', () => {
  assert.equal(champCsv('a;b'), '"a;b"');
  assert.equal(champCsv('dit "oui"'), '"dit ""oui"""');
  assert.equal(champCsv('ligne\nsuite'), '"ligne\nsuite"');
  assert.equal(champCsv('simple'), 'simple');
});
```

(`champCsv(s: string): string` exporté de `lib/baremes.ts`.)

- [ ] **Step 2-4:** Run → FAIL, implement, Run → PASS.
- [ ] **Step 5: Commit** : `git commit -m "site : barèmes OPCO en CSV sous Licence Ouverte"`

### Task 8: Page `/baremes-opco/`

**Files:**
- Create: `apps/web/src/app/baremes-opco/page.tsx`, `apps/web/src/app/baremes-opco/opengraph-image.tsx`
- Create: `apps/web/src/components/baremes/TableauComparatif.tsx` (tableau ≥ 768 px, blocs `<dl>` par OPCO en dessous ; `ConfidenceBadge` pour la fiabilité)
- Modify: `apps/web/src/lib/metadonnees.ts` (`PAGES.baremes` : titre `Barèmes des OPCO {annee} : coûts horaires et plafonds`, où `{annee}` est le maximum de `ANNEE_DES_BAREMES` (spec 8.3), chemin `/baremes-opco/`, description avec la date de vérification la plus récente)
- Modify: `apps/web/src/lib/donnees-structurees.ts` (`noeudJeuDeDonnees(): Noeud`, type `Dataset`)
- Test: `apps/web/tests/metadonnees.test.ts`, `apps/web/tests/baremes.test.ts`

**Interfaces:**
- Consumes: Tasks 2 à 7 ; `CHANGEMENTS_OPCO` (`@opco/core`) ; `adresseDuSimulateur`.
- Produces: `noeudJeuDeDonnees(modifieLe: string): Noeud` → `{ '@type': 'Dataset', name, description, url, dateModified, creator: { '@id': ID_EDITEUR }, license: 'https://www.etalab.gouv.fr/licence-ouverte-open-licence/', isAccessibleForFree: true, distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: adresseAbsolue('/baremes-opco/baremes-opco.csv') }] }`.

Contenu de la page, dans l'ordre de la conception (section 7.1) : chapeau (dates de vérification la plus ancienne et la plus récente, plafonds HT, l'OPCO décide) ; tableau ; barèmes par branche (liens `BranchePubliee.chemin`, avis de `avisSansPage`) ; échéances (masquées si vide) ; ce qui a changé (masqué si `CHANGEMENTS_OPCO` vide) ; téléchargement avec la mention « Licence Ouverte 2.0 (Etalab). Citez : financementopco.fr, barèmes vérifiés le {date} » ; liens simulateur, `/opco/`, `/quel-est-mon-opco/`. Une ligne dont `enAttente` est vrai porte « barème {annee}, en attente de la publication {annee + 1} ».

- [ ] **Step 1: Write the failing tests**

```ts
test('PAGES.baremes', () => { assert.equal(PAGES.baremes.chemin, '/baremes-opco/'); });
test('Dataset sous Licence Ouverte avec le CSV', () => {
  const n = noeudJeuDeDonnees('2026-11-27');
  assert.equal(n['@type'], 'Dataset');
  assert.equal(n.license, 'https://www.etalab.gouv.fr/licence-ouverte-open-licence/');
  assert.match(JSON.stringify(n.distribution), /baremes-opco\.csv/);
});
```

- [ ] **Step 2-4:** Run → FAIL, implement, Run → PASS.
- [ ] **Step 5: Build et contrôle visuel** : `npm run build --workspace web`, puis la page à 320, 768 et 1 280 px (aucun défilement horizontal, en-têtes lus par le lecteur d'écran, surligneur sur un montant au plus).
- [ ] **Step 6: Commit** : `git commit -m "site : page comparative des barèmes OPCO"`

### Task 9: Pages de branche `/opco/[slug]/[branche]/`

**Files:**
- Create: `apps/web/src/app/opco/[slug]/[branche]/page.tsx`, `.../opengraph-image.tsx`
- Modify: `apps/web/src/lib/metadonnees.ts` (`descriptionDeBranche(b: BranchePubliee): DescriptionDePage`)
- Modify: `apps/web/src/lib/baremes.ts` (`exempleDeCalcul`)
- Modify: `apps/web/src/components/opco/Branche.tsx` (`CarteBranche` : lien « Voir la page de la branche » ; la note longue reste sur la page de branche, la carte n'en garde que la première phrase via `premierePhrase`)
- Test: `apps/web/tests/baremes.test.ts`, `apps/web/tests/metadonnees.test.ts`

**Interfaces:**
- Consumes: `branchesPubliees`, `dateDeLaValeur`, `adresseDuSimulateur`, `calculateFunding`, `createInitialWizardState`, `applyVarianteBranche` (`@opco/core`), `lignesDuBareme`, `idccRepliees`, `resumeIdcc`, `alertesDeLaBranche` (`lib/fiche.ts`).
- Produces:
  - `generateStaticParams()` → les 36 `{ slug, branche }` de `branchesPubliees`.
  - `exempleDeCalcul(b: BranchePubliee): { heures: 14; coutHT: number; finance: number; reste: number; hypotheses: string } | null` : formation transverse de 14 h, 1 salarié, entreprise de moins de 11 salariés, coût HT = 14 × le plafond horaire inter de la branche (ou de l'OPCO) ; `null` si aucun plafond horaire n'est publié. `finance` et `reste` viennent de `calculateFunding` (ligne pédagogique), jamais d'un calcul refait à la main.
  - `descriptionDeBranche(b)` : titre `b.titre`, chemin `b.chemin`, description avec la date de vérification.

- [ ] **Step 1: Write the failing tests**

```ts
test('exemple de calcul tiré du moteur, jamais négatif', () => {
  for (const b of branchesPubliees(EMBEDDED_OPCOS)) {
    const e = exempleDeCalcul(b);
    if (e) { assert.ok(e.finance >= 0 && e.reste >= 0); assert.equal(e.finance + e.reste, e.coutHT); }
  }
});
test('coiffure (OPCO EP) : 14 h à 25 € HT/h', () => {
  const b = branchesPubliees(EMBEDDED_OPCOS).find((x) => x.variante.id === 'coiffure')!;
  assert.equal(exempleDeCalcul(b)?.coutHT, 350);
});
test('descriptionDeBranche', () => {
  const b = branchesPubliees(EMBEDDED_OPCOS)[0];
  assert.equal(descriptionDeBranche(b).chemin, b.chemin);
});
```

- [ ] **Step 2-4:** Run → FAIL, implement, Run → PASS. Page : titre, liste des IDCC repliée comme sur la fiche OPCO (`idccRepliees`, `resumeIdcc`), valeurs avec `ConfidenceBadge`, source et `dateDeLaValeur`, échéances qui touchent la branche, exemple de calcul annoncé comme tel, bouton « Calculer pour mon entreprise » (`adresseDuSimulateur`), liens vers la fiche OPCO et `/baremes-opco/` ; `grapheDePage` avec `intermediaires: [{ nom: 'Les 11 OPCO', chemin: '/opco/' }, { nom: opco.name, chemin: '/opco/<slug>/' }]`.
- [ ] **Step 5: Build, contrôle visuel** de `/opco/constructys/batiment/` et `/opco/opco-ep/coiffure/` à 320 et 1 280 px ; contrôler que le lien du simulateur présélectionne la branche.
- [ ] **Step 6: Commit** : `git commit -m "site : une page par barème de branche"`

### Task 10: Faire connaître le référentiel (menu, accueil, sitemap, llms.txt)

**Files:**
- Modify: `apps/web/src/components/site/NavigationClient.tsx:18-26` (l'entrée `{ href: '/opco', label: 'Les 11 OPCO' }` devient `{ href: '/baremes-opco', label: 'Barèmes OPCO' }` : la ligne de 1 280 px reste à sa longueur, et `/baremes-opco/` mène aux 11 fiches ; `/opco/` reste lié depuis le pied de page)
- Modify: `apps/web/src/components/site/SiteFooter.tsx:29-36` (lien `Barèmes des OPCO 2026`)
- Modify: `apps/web/src/app/page.tsx` (nouvelle section « 02 · Barèmes » juste après le hero : quatre OPCO tirés de `lignesDuComparatif`, coût inter et plafond, lien « Voir les 11 OPCO » ; renuméroter les repères suivants jusqu'à « 07 · Conseil »)
- Modify: `apps/web/src/app/sitemap.ts` (`/baremes-opco/` priorité 0.9, date = vérification la plus récente ; les 36 pages de branche, date = `derniere_verification` de l'OPCO, priorité 0.7)
- Modify: `apps/web/src/app/llms.txt/route.ts` (lien vers `/baremes-opco/` et vers le CSV)
- Test: `apps/web/tests/mentions.test.ts` (plan du site)

- [ ] **Step 1: Write the failing test**

```ts
test('le plan du site contient le référentiel et les 36 branches', () => {
  const a = sitemap().map((e) => e.url);
  assert.ok(a.includes(`${ADRESSE_DU_SITE}/baremes-opco/`));
  assert.equal(a.filter((u) => /\/opco\/[^/]+\/[^/]+\/$/.test(u)).length, 36);
});
```

- [ ] **Step 2-4:** Run → FAIL, implement, Run → PASS.
- [ ] **Step 5: Commit** : `git commit -m "site : le référentiel des barèmes dans le menu, l'accueil, le plan du site et llms.txt"`

### Task 11: Vérification d'ensemble, puis arrêt

- [ ] **Step 1:** `npm test && npm run typecheck && npm run test:web && npm run check:charte && npm run check:tirets` → tout PASS.
- [ ] **Step 2:** `npm run build --workspace web` → sortie sans erreur ; `apps/web/out/baremes-opco/index.html`, `apps/web/out/baremes-opco/baremes-opco.csv` et 36 dossiers `apps/web/out/opco/*/*/index.html` présents ; les montants sont dans le HTML généré.
- [ ] **Step 3:** Panneau navigateur sur la sortie servie localement : accueil, `/baremes-opco/`, deux pages de branche, simulateur ouvert depuis une page de branche ; 320, 768, 1 280 px ; mouvement réduit ; aucune erreur de console.
- [ ] **Step 4:** **S'arrêter** et demander à l'utilisateur : push, pull request vers `main`, fusion, archive `financementOPCO-hostinger-<date>.zip` (jamais un nom existant), dépôt, IndexNow des nouvelles adresses. Chaque étape sur son accord.

