# Référentiel des barèmes OPCO et montant express : conception

Date : 30/11/2026. Statut : validé par l'utilisateur le 30/11/2026. Dépôt : `opco-mobile`, site `apps/web` (Next.js en export statique, hébergé chez Hostinger sur financementopco.fr).

## 1. Intention

L'utilisateur veut que financementopco.fr devienne la référence du secteur pour connaître les montants que les OPCO financent. Un service d'assistance avec une équipe dédiée viendra dans un second temps, courant 2027 ; il est hors du champ de ce document.

Point de départ : une analyse de https://financement-opco.fr/ (30/11/2026). Ce site est un logiciel en bêta pour organismes de formation, avec calculateur derrière un compte. On en retient ce qui sert notre intention :

- les montants rendus visibles tout de suite, au lieu d'être au bout d'un parcours ;
- l'identification de l'OPCO par SIREN ou SIRET ;
- la question du bon moment pour déposer une demande ;
- un ensemble de ressources de référence (barèmes, annuaire, conventions collectives).

On n'en retient pas : les chiffres sans source (taux de refus, « jusqu'à 50 % de refus après octobre »), les témoignages et notes affichées sans preuve, le compte obligatoire, les cookies de mesure d'audience.

Aujourd'hui, nos montants existent mais se trouvent au bout du simulateur ou au fond des fiches `/opco/[slug]/`. Le site affirme aussi un service qui n'existe pas (voir lot 0).

## 2. Ce que le site offre réellement (à respecter partout)

- Un simulateur gratuit, sans inscription, calculé dans le navigateur, sans cookie.
- Des guides et des fiches par OPCO, sourcés et datés.
- Des conseils par e-mail sur demande (contact@financementopco.fr et formulaire `/contact/`), réponse sous 48 h ouvrées.
- **Pas** de montage de dossier, **pas** de dépôt de demande à la place du client.

## 3. Objectifs, non-objectifs, anti-objectifs

**Objectifs**

1. Supprimer toute promesse de montage de dossier (lot 0).
2. Publier un référentiel des barèmes 2026 des 11 OPCO et des barèmes de branche déjà présents dans les données (37 variantes, dont 36 branches et un regroupement AKTO à enveloppe épuisée), chaque valeur avec sa source et une date de vérification (lot A).
3. Donner un montant en quelques secondes depuis l'accueil, à partir du nom, du SIREN, du SIRET ou de la convention collective de l'entreprise (lot B).
4. Être cité par Google et par les assistants IA : tableaux HTML réels, données structurées, dates visibles.

**Non-objectifs**

- Le service d'assistance de 2027 (aucune page d'offre, aucun tarif).
- Les blocs « avant / après » par profil vus sur financement-opco.fr (piste pour plus tard).
- Une page par convention collective pour les 956 IDCC de la table : environ 920 n'auraient que le barème général de leur OPCO (contenu pauvre aux yeux de Google). Seules les 37 branches ayant des montants propres ont une page.
- Le public des organismes de formation comme cible principale.
- L'application mobile `apps/mobile` (inchangée).

**Anti-objectifs (ce qui serait un échec même si tout marche)**

- Un montant, un plafond, une date ou un taux affiché sans source officielle lue et citée dans les données. Pas de taux d'acceptation estimé, pas de « météo » calculée.
- Un texte qui laisse croire que nous montons ou déposons des dossiers.
- Un compte, un cookie, un traceur, une donnée de l'utilisateur conservée.
- Une baisse de qualité perçue par Google (pages minces, contenu dupliqué entre le référentiel et les fiches OPCO).

## 4. Contraintes

- Règles du projet (mémoire et CI) : identité financementopco (`apps/web/DESIGN.md` : papier, encre, bleu de Prusse, surligneur sur un seul montant par écran, Newsreader, Instrument Sans, DM Mono, filets et tableaux plutôt que cartes, aucune ombre ni dégradé) ; gardes `npm run check:charte` et `npm run check:tirets` ; jamais de tiret cadratin ; ton direct, sans formules creuses.
- Aucun montant inventé : toutes les valeurs viennent de `packages/core/data/opcos/*.json` (par valeur : `value`, `confidence`, `source_url`, `note` selon `SourcedNumberSchema` ; par OPCO : `derniere_verification`), `variantes_branche` et `alertes`. La date affichée pour une valeur est celle que sa note donne (« vérifié le … », déjà lue par `apps/web/src/lib/format.ts`), à défaut la `derniere_verification` de l'OPCO.
- Le schéma du cœur (`packages/core/src/schema.ts`) et `calculator.ts` sont partagés avec l'application mobile : ce projet ne les modifie pas, sauf ajout d'un schéma nouveau pour `changements.json`.
- Jamais d'appel à `api.francecompetences.fr`. Permis : l'API Recherche d'entreprises (déjà utilisée par `packages/core/src/entreprise.ts` et `apps/web/src/lib/entreprise.ts`) et l'API tabulaire de data.gouv.fr pour la Table SIRET-OPCO (ressource `b2452a3d-7786-4a26-99c3-0389fbb3763e`, colonnes SIRET, IDCC, OPCO_PROPRIETAIRE, OPCO_GESTION, CORS ouvert).
- Export statique : toute page est générée au build ; les appels d'API se font depuis le navigateur.
- Animations : règles de `DESIGN.md` section 7 (aucune boucle, scènes de moins de 5 s, rien de masqué sans JavaScript, mouvement réduit respecté).
- Accessibilité : WCAG 2.2 AA, tableaux avec en-têtes de lignes et de colonnes, lisibles à 320 px.
- Pas de commit sur `main`, pas de push, de pull request, de fusion ni de dépôt en ligne sans accord explicite de l'utilisateur, à chaque fois.

## 5. Démarches envisagées

| Démarche | Ce qu'elle apporte | Ce qu'elle coûte |
|---|---|---|
| **A. Référentiel des barèmes** (page comparative, pages de branche, échéances, historique) | Autorité, citations par Google et les assistants IA, construit avec les données existantes | Le visiteur fait encore le calcul lui-même |
| **B. Montant express** sur l'accueil (entreprise ou IDCC, durée, coût) | La promesse « un montant en dix secondes », sans compte | Brancher la Table SIRET-OPCO et un calcul simplifié |
| **C. Une page par convention collective** (956 pages) | Couverture de recherche maximale | Environ 920 pages minces, risque pour tout le site |

**Choix de l'utilisateur (30/11/2026) : A, puis B.** C est écartée, sauf pour les 36 branches qui ont des montants propres (incluses dans A).

## 6. Lot 0 : remettre l'offre en accord avec la réalité

Livré en premier, seul, parce qu'il corrige une affirmation fausse.

- Accueil (`apps/web/src/app/page.tsx`, section `#accompagnement`) : repère « 06 · Conseil », titre « Un conseil sur votre financement ». Texte : le simulateur et les fiches couvrent la plupart des cas ; pour une situation particulière, un conseiller formation répond par e-mail sous 48 h ouvrées ; la demande de prise en charge se dépose sur le portail de l'OPCO, par l'entreprise. Bouton « Poser une question » vers `/contact/`. La liste « Formations proposées » et la mention de SFG Développement, organisme certifié Qualiopi, restent.
- Contact (`apps/web/src/app/contact/page.tsx`) : remplacer « un dossier de prise en charge à monter » par « un montant à vérifier » ; remplacer « Accompagnement assuré par SFG Développement » par « Conseils assurés par SFG Développement ».
- Sujets du formulaire (`apps/web/src/lib/contact.ts`, l. 12 à 18) : « Estimer ou monter un dossier de financement OPCO » devient « Vérifier un montant ou un financement OPCO ».
- `/a-propos/` (l. 67) décrit SFG Développement comme faisant du « montage des dossiers de financement » : c'est vrai pour l'entreprise (réponse de l'utilisateur, 30/11/2026), la phrase reste. Seul le site ne propose pas ce service.
- Vérifier aussi `llms.txt`, les données structurées (`lib/donnees-structurees.ts`) et les métadonnées (`PAGES`) : aucune mention d'un montage de dossier par le site.

## 7. Lot A : le référentiel des barèmes

### 7.1 Page comparative `/baremes-opco/`

Adresse sans année pour durer ; titre « Barèmes des OPCO 2026 », l'année vient d'une constante mise à jour par la veille.

Contenu, dans cet ordre :

1. **Chapeau** : ce que la page contient, la date de la dernière vérification la plus ancienne et la plus récente, le rappel que les montants sont des plafonds hors taxes et que l'OPCO décide.
2. **Tableau comparatif des 11 OPCO** : une ligne par OPCO, colonnes coût horaire (inter, intra, métier), plafond annuel ou plafonds selon la taille, prise en charge des salaires, frais annexes, délai de validation, vérifié le, source. Quand un champ vaut `depends_on_branche`, la case dit « Selon branche » et renvoie à la section 3. Le niveau de confiance est affiché avec `ConfidenceBadge` (« Exact », « Estimé », « Selon branche ») ; une valeur absente s'écrit « non publié », comme dans `lib/fiche.ts`. Sur ordinateur, un vrai `<table>` ; sous 768 px, un bloc par OPCO (liste de définitions) pour rester lisible sans défilement horizontal.
3. **Barèmes par branche** : les 36 branches regroupées par OPCO, chacune avec ses IDCC et un lien vers sa page. Le regroupement AKTO `akto-pdc-2026-epuise` (7 conventions, enveloppe 2026 épuisée) apparaît ici comme un avis sourcé, sans page propre.
4. **Échéances publiées** : toutes les `alertes` de type `echeance` (5 au 30/11/2026, chez AKTO, Atlas, OPCO EP et Opcommerce), regroupées par OPCO, chacune avec son extrait, sa source et sa date de vérification (`verifie_le`). Le schéma n'a pas de date structurée : pas de tri chronologique ni de calcul « passée / à venir » automatique. La veille mensuelle retire ou met à jour les échéances dépassées. C'est notre réponse honnête au « bon moment pour déposer » : uniquement ce que les OPCO publient, aucune estimation. La section ne s'affiche que s'il y a au moins une échéance.
5. **Ce qui a changé** : voir 7.3. La section ne s'affiche que s'il y a au moins une entrée.
6. **Télécharger** : le tableau en CSV, sous Licence Ouverte 2.0 (voir 7.4).
7. **Liens** : simulateur, fiches OPCO, recherche de l'OPCO par IDCC.

Le surligneur n'est employé que sur un montant de l'écran, ou pas du tout sur cette page (au choix du constructeur, selon `DESIGN.md`).

### 7.2 Pages de branche `/opco/[slug]/[branche]/`

36 pages générées au build depuis `variantes_branche` (l'`id` de la variante sert d'adresse ; `akto-pdc-2026-epuise` exclu, voir 7.1). Pour chacune :

- titre « {Branche} : barème {OPCO} 2026 » ; la ou les conventions collectives (IDCC) en liste sous le titre, repliée au-delà de dix (le bâtiment en compte 76) ;
- les valeurs de la variante avec leur source, leur date et leur niveau de confiance ;
- les échéances de l'OPCO qui concernent cette branche ou toutes les branches ;
- un exemple de calcul obtenu par `packages/core/src/calculator.ts` avec le barème réel de la branche (durée et coût d'exemple annoncés comme tels) ;
- un lien « Calculer pour mon entreprise » vers le simulateur, avec l'IDCC pré-rempli. Le simulateur ne lit aujourd'hui aucun paramètre d'adresse : le lot A ajoute la lecture de valeurs initiales (`idcc`, puis `siren`, `heures`, `cout` pour le lot B), validées et ignorées si invalides ;
- un lien vers la fiche OPCO et vers `/baremes-opco/`.

Pour éviter le contenu dupliqué, la fiche OPCO garde ses cartes de branche mais chacune pointe vers la page de branche ; le texte détaillé (note longue) vit sur la page de branche.

### 7.3 Historique des changements

Nouveau fichier de données `packages/core/data/changements.json` : une entrée par changement **décidé par un OPCO**, avec date d'effet publiée par l'OPCO, OPCO, branche éventuelle, champ, ancienne valeur, nouvelle valeur, source. Nos propres corrections de données n'y entrent pas : les présenter comme des changements d'OPCO serait faux.

Contenu initial : tri à la main des 17 commits qui touchent `packages/core/data/opcos/` depuis le 01/10/2026 (la plupart sont des corrections ou des révérifications, comme 6621ca3) ; seules les entrées dont la source publie une date d'effet sont retenues (exemple repéré : AKTO, HCR, rémunération prise en charge à 14 €/h depuis le 21/10/2026, commit ad7f5d5). La section peut donc démarrer presque vide ; elle grandit avec la veille mensuelle, qui ajoute une entrée à chaque changement constaté. Le fichier a son propre schéma (nouveau, dans le cœur) et un test.

### 7.4 Données ouvertes

Le build écrit `/baremes-opco/baremes-opco-2026.csv` (UTF-8 avec BOM pour Excel, séparateur point-virgule, une ligne par OPCO et une par branche, colonnes du tableau plus `source_url` et `derniere_verification`). Licence : Licence Ouverte 2.0 d'Etalab (choix de l'utilisateur, 30/11/2026), indiquée sous le lien de téléchargement avec la mention de source attendue (« financementopco.fr, barèmes vérifiés le … ») ; les extraits cités des sites des OPCO restent attribués à leur OPCO par la colonne `source_url`.

### 7.5 Référencement et assistants IA

- Données structurées : `Dataset` sur `/baremes-opco/` (nom, description, `dateModified`, `creator` = éditeur déjà déclaré, `distribution` = le CSV, `license` = https://www.etalab.gouv.fr/licence-ouverte-open-licence/) ; `BreadcrumbList` sur toutes les nouvelles pages.
- Sitemap, `llms.txt`, images de partage (même gabarit que les pages existantes).
- Menu principal : entrée « Barèmes » ; pied de page : lien.
- Accueil : une nouvelle section courte, placée juste après le hero, qui présente le tableau (trois ou quatre OPCO, lien « Voir les 11 OPCO ») ; la numérotation des repères suit.
- Les montants restent du texte dans le HTML généré (pas de rendu par JavaScript seulement).

## 8. Lot B : le montant express

### 8.1 Ce que voit le visiteur

Un encart dans le hero de l'accueil, à la place de la feuille d'exemple actuelle ou à côté (au constructeur de juger, maquette à montrer avant). Trois champs :

1. **Votre entreprise** : nom, SIREN ou SIRET, avec suggestions (API Recherche d'entreprises, comme le simulateur) ; lien secondaire « Je connais ma convention collective » qui bascule vers un champ IDCC.
2. **Durée de la formation** en heures.
3. **Coût de la formation** HT.

Plus un choix du type de formation (transverse par défaut, ou métier) quand l'OPCO distingue ces coûts. Pas de choix « intra » : `calculator.ts` ne lit pas `cout_horaire_intra` et le cœur n'est pas modifié.

Résultat sous l'encart : OPCO, branche retenue, prise en charge des frais pédagogiques (le montant surligné), reste à charge sur le coût saisi (jamais négatif), puis, à part et seulement quand le barème les prévoit, les salaires et les frais annexes que l'OPCO peut rembourser en plus. Ensuite la source et la date du barème, et les hypothèses retenues (effectif, type de formation). Bouton « Affiner dans le simulateur » qui transmet ce qui a été saisi. Quand le barème ne permet pas de chiffrer (pas de barème publié, niveau « non publié »), le résultat le dit et renvoie au simulateur et à la fiche OPCO, sans montant.

### 8.2 Comment

- Calcul par `packages/core/src/calculator.ts` et les données embarquées, dans le navigateur. Aucun envoi des réponses, aucun cookie.
- Identification : l'API Recherche d'entreprises donne SIREN, établissements, IDCC, effectif ; la Table SIRET-OPCO (API tabulaire de data.gouv.fr, appel `SIRET__exact`) complète `opco-resolver.ts` quand un SIRET est connu (pour un SIREN, le SIRET du siège). Quand la table répond, elle l'emporte sur `idcc-opco.json` et donne la certitude `confirme`, que `opco-resolver.ts` réserve déjà à cette source. Colonne retenue : le constructeur vérifie sur la documentation de la ressource ce que signifient `OPCO_PROPRIETAIRE` et `OPCO_GESTION` ; quand les deux diffèrent, l'encart affiche les deux avec une phrase d'explication et renvoie au simulateur, sans montant. Si l'appel échoue ou ne renvoie rien, on retombe sur `idcc-opco.json` et on le signale.
- Politique de sécurité du contenu : `apps/web/public/.htaccess` ne fixe pas de `connect-src` ; rien à ajouter. Si un `connect-src` est introduit un jour, il devra autoriser les deux API.
- Les valeurs initiales par l'adresse sont construites au lot A (7.2) ; le lot B s'en sert pour « Affiner dans le simulateur ».

### 8.3 Passage de 2026 à 2027

Le référentiel et l'encart affichent, pour chaque OPCO, l'année du barème appliqué. Du 1er janvier jusqu'à ce que la veille ait relu les barèmes 2027 d'un OPCO, sa ligne garde le barème 2026 avec la mention « barème 2026, en attente de la publication 2027 ». Le titre de `/baremes-opco/` et le nom du CSV prennent l'année la plus récente présente dans les données.

## 9. Livraison

Un lot par branche et par pull request, dans l'ordre 0, A, B. Chaque lot : tests du cœur et du site, `check:charte`, `check:tirets`, build, contrôle visuel à 320 px, 768 px et grand écran, puis, sur accord de l'utilisateur à chaque étape, push, pull request, fusion, archive Hostinger suffixée (jamais un zip existant écrasé), dépôt, IndexNow pour les nouvelles adresses.

## 10. Laissé au constructeur

- Les noms de composants, la découpe des fichiers, la forme exacte du schéma de `changements.json`.
- La présentation du niveau de confiance dans le tableau, en restant cohérent avec les fiches OPCO.
- La place exacte de l'encart du lot B dans le hero, sous réserve d'une maquette montrée à l'utilisateur avant d'écrire le code.
- Les textes, dans le ton du site et selon les règles de rédaction.

## 11. Choix faits par Claude après la relecture (à vérifier par l'utilisateur)

1. « Ce qui a changé » ne contient que les changements décidés par un OPCO, datés de leur date d'effet ; nos corrections n'y figurent pas, et la section peut démarrer presque vide.
2. Le montant surligné de l'encart est la prise en charge des frais pédagogiques ; salaires et frais annexes sont affichés à part.
3. Pas de choix « intra » dans l'encart ; le cœur partagé avec l'application mobile n'est pas modifié.
4. Le regroupement AKTO à enveloppe épuisée n'a pas de page : 36 pages de branche, titre sans numéro d'IDCC.
5. Les échéances sont affichées par OPCO, sans tri par date (le schéma n'en a pas) ; la veille retire celles qui sont dépassées.
6. La Table SIRET-OPCO l'emporte sur la table IDCC quand elle répond ; si les deux colonnes OPCO diffèrent, pas de montant express.
7. En janvier, chaque ligne garde son barème 2026 avec la mention de l'attente du barème 2027.
8. La lecture des valeurs initiales du simulateur par l'adresse est faite dès le lot A.

## 12. Questions ouvertes pour l'utilisateur

1. Réglée le 30/11/2026 : la mention de l'à-propos sur SFG Développement est vraie et reste.
2. Réglée le 30/11/2026 : le CSV et le jeu de données sont publiés sous Licence Ouverte 2.0 d'Etalab.

Plus aucune question ouverte.

