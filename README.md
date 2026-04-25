# AuthifyMe Pay — Backend

Backend Node.js + Express construit pour AuthifyMe Pay, cabinet de recrutement parisien spécialisé en Paie, RH et SIRH (30+ ans d'activité, clients comme Capgemini, Monoprix, SeLoger). Le cabinet avait un site vitrine en HTML/CSS/JS vanilla avec trois scripts PHP derrière pour le contact, la candidature et la prise de RDV. Pas d'admin, pas d'API, pas de moyen de suivre les leads autrement qu'en consultant les emails.

J'ai reconstruit toute la couche serveur + un mini-dashboard admin React. Le projet est en portfolio, mais il est réel : le cabinet l'utilise pour suivre ses candidats et ses RDV au quotidien.

## Ce que ça fait

Trois choses principales.

**Une API REST propre** sous `/api/*` : auth JWT avec refresh token en cookie HttpOnly, CRUD candidats / entreprises / offres / rendez-vous / candidatures / contacts, agrégations pour le dashboard (`/api/stats/dashboard`). Validation Zod à l'entrée, pagination standardisée, rôles ADMIN / CANDIDATE / COMPANY, rate limiting différencié selon la sensibilité des endpoints.

**Des "compat shims"** sous `/send-booking.php`, `/send-candidature.php`, `/send-contact.php`. Le front legacy (dans `references/`) reste intact — je n'ai pas changé une ligne de son HTML/JS, j'ai juste remplacé les endpoints PHP qu'il appelait. Les shims traduisent les champs français (`prenom`, `nom`, `telephone`, `mobilite`…) vers les services REST. Le jour où on refait le front en React, on débranche les shims en commentant une ligne dans `server.js`.

**Un dashboard admin React** sous `/admin/*` pour mon père. Login, 4 cartes de stats sur la page d'accueil, table des RDV avec boutons Confirmer / Annuler, table des candidats avec filtres et téléchargement CV, table des contacts avec marquage "traité". Rien de fancy, c'est pensé pour qu'il clique et trouve ses infos en 3 secondes.

## Stack

Côté serveur : Node.js, Express, Prisma sur SQLite en dev (migration vers PostgreSQL sera un changement de `provider` + URL), JWT + bcrypt, Zod pour la validation, Helmet + CORS + express-rate-limit pour la sécurité, Multer pour l'upload des CV.

Côté dashboard : React + Vite + Tailwind + shadcn/ui, React Router, Axios avec intercepteur de refresh auto. Le access token ne quitte jamais la mémoire (pas de `localStorage`, pour limiter l'impact d'un XSS). Le refresh token vit en cookie HttpOnly scopé sur `/api/auth` uniquement.

Pas de TypeScript. J'aurais pu en mettre mais pour un projet solo de cette taille j'ai préféré rester en JS. J'avais pas envie de me battre avec la config et les types Prisma en parallèle des features.

## Comment je l'ai construit

J'ai découpé en 7 étapes que j'ai validées une par une avec mon père. Chaque étape = une session avec tests curl à la fin.

**Étape 1 — Serveur minimal.** `npm init`, Express, les middlewares de base (helmet, cors, morgan), un `/api/health`. L'idée c'était de vérifier la boucle "je démarre, je curl, ça répond" avant d'empiler quoi que ce soit.

**Étape 2 — Prisma + schéma.** Première galère : Prisma 7 venait juste de sortir et cassait la syntaxe classique `datasource db { url = env("DATABASE_URL") }` en la déplaçant vers un fichier `prisma.config.ts` séparé avec un adapter. La doc était à moitié écrite, les tutoriels obsolètes. J'ai épinglé Prisma 6 et j'ai avancé. Deuxième subtilité : **SQLite ne supporte pas les `enum` natifs via Prisma**. Contournement que j'ai aimé : champs `String` au niveau DB, constantes JS figées (`Object.freeze`) comme source de vérité, validation Zod au niveau API. Migration PostgreSQL un jour = remplacer `String` par `enum`, les constantes et les schémas Zod restent les mêmes.

**Étape 3 — Auth JWT + bcrypt.** Access token 15 min, refresh token 7 jours en cookie `HttpOnly Secure SameSite=Strict` avec `path=/api/auth`. Un petit détail qui me tient à cœur : la défense contre les *timing attacks* au login. J'appelle toujours `bcrypt.compare` même si l'email n'existe pas, en comparant contre un hash factice calculé au démarrage. Sinon le temps de réponse différent entre "email connu, mauvais pass" et "email inconnu" permet d'énumérer les comptes. Message d'erreur identique ("Identifiants invalides.") dans les deux cas, pas d'indice.

**Étape 4 — Endpoints métier.** La plus grosse. 20+ fichiers créés : routes, controllers, services, schémas Zod, middleware multer pour les uploads, helper mapping FR↔EN pour les shims, helper iCal pour générer les `.ics` des RDV à la main (RFC 5545, zéro dépendance — 40 lignes). Pendant les tests j'ai trouvé 4 bugs que j'ai corrigés à la volée :

- `req.query` est **read-only en Express 5** (breaking change silencieux depuis Express 4). Mon middleware `validate` plantait en 500 quand il essayait de remplacer `req.query` par la version coerce-ée par Zod. Fix : `Object.defineProperty(req, 'query', {...})` qui bypass le getter local au scope de la requête.
- `errorMap` de Zod 3 a disparu en Zod 4 et mes messages custom sur `z.literal(true, {...})` restaient en anglais ("Invalid input: expected true"). Bascule sur `z.boolean().refine(v => v === true, { message: '...' })`, ça marche dans les deux versions.
- Migration Prisma bloquée parce que le rename `mobility → workMode` impliquait d'ajouter une colonne `NOT NULL` sur des lignes existantes. En dev avec des données de seed seulement, solution pragmatique : `rm prisma/dev.db*`, réapplication sur base vierge, re-seed.
- Le shim `/send-booking.php` recevait du multipart depuis le widget front (le widget utilise `new FormData(form)`, pas de l'urlencoded), donc `req.body` arrivait undefined et mon controller plantait en destructurant. Fix : `multer().none()` devant le handler pour parser les champs texte.

**Étape 5 — Front legacy sur le même serveur.** J'ai monté `express.static(references)` sur `/` après les shims. Et là j'ai découvert un trou de sécurité en testant : `admin-bookings.php` et `reminder-cron.php` n'avaient pas de shim, donc Express les servait en **raw** avec `Content-Type: application/x-httpd-php`. Le code PHP complet du dashboard admin et du cron fuitait publiquement — logique d'auth, hash du mot de passe admin, tout. En prod ça aurait été grave. Fix : un middleware garde placé entre les shims et le static, qui bloque tout `*.php` non capturé en renvoyant un 404.

**Étape 6 — Fix candidature + RGPD.** Mon père a testé dans le navigateur, deux bugs sont ressortis : d'abord l'upload de CV ne marchait pas (le shim candidature avait `multer().none()` qui rejetait tout fichier, je l'ai remplacé par un middleware dédié avec `.fields([{name:'cv'}, {name:'lettre_motivation'}])` + handler d'erreur router-level qui formate les erreurs Multer en `{ok:false, error:"Fichier trop volumineux (5 Mo max)."}`). Ensuite les **formulaires de candidature sur les pages d'offres n'avaient pas de case RGPD**. Donc non-conformité CNIL + backend qui rejetait toutes les candidatures en 400. Exception à la règle "references en lecture seule" : j'ai patché 6 fichiers HTML avec le même markup que `candidature-spontanee.html` (seul fichier qui avait la case) + 3 lignes de JS par fichier pour injecter `consent=1` dans la FormData et déclencher `reportValidity()` pour obtenir le popup natif "Veuillez cocher cette case…".

**Étape 7 — Dashboard admin React.** J'ai découpé en 2 sessions. Session 1 : setup Vite + Tailwind + shadcn/ui, auth avec intercepteur axios pour le refresh automatique sur 401, page de login. Session 2 : les 4 pages métier + intégration Express qui sert le build. Anecdote shadcn : la v4 venait de sortir et exigeait Tailwind 4. J'ai rétrogradé sur `shadcn@2` pour rester sur Tailwind 3, donc les composants s'ajoutent avec `npx shadcn@2 add ...` et pas `@latest`.

## Architecture en gros

Le serveur Express empile 5 couches sur le port 3000, dans cet ordre strict (l'ordre compte pour la sécurité, pas juste pour le routing) :

```
/api/*                 API REST propre
/send-*.php            compat shims front legacy
[garde anti-*.php]     bloque toute fuite de code PHP non shimé
/admin/*               dashboard React (build Vite)
/uploads/cvs/*.pdf     CV uploadés en statique (read-only)
/                      front legacy statique (references/)
```

Côté code, architecture classique en couches : **routes → controllers → services → Prisma**. Les controllers ne font que de l'interface HTTP (parse `req`, format `res`), toute la logique métier est dans les services. Ça m'a permis de partager le même service layer entre les endpoints REST `/api/*` et les shims `/send-*.php` — zéro duplication.

Les schémas Prisma côté métier : `User` (auth), `Candidate`, `Company`, `Job`, `Appointment`, `JobApplication`, `Contact`, `Article`. Les FK ont `onDelete: Cascade` partout, pour que la suppression d'un User déclenche un droit à l'oubli RGPD propre en un SQL.

## Génération statique

Le front public (offres et actualités) reste en HTML statique pour préserver le SEO et les rich results Google (JobPosting, Article). Mais derrière le décor, c'est la DB qui est source de vérité — Richard édite ses offres et articles depuis le dashboard admin, et un service de templating régénère les fichiers dans `references/` au moment de la publication.

L'architecture est en 3 couches :

1. **DB** (Prisma) — `Job` et `Article` avec un champ `publicationStatus DRAFT|PUBLISHED` orthogonal au statut de recrutement. Une offre n'est visible publiquement que si `publicationStatus=PUBLISHED ET status=OPEN`.
2. **Templates** — `references/offres/_template.html` et `references/_article-template.html` contiennent le HTML squelette avec des placeholders `{{title}}`, `{{slug}}`, etc. + des marqueurs conditionnels `<!-- IF_X_START -->...<!-- IF_X_END -->`.
3. **Service de génération** ([src/services/staticGenerator.service.js](src/services/staticGenerator.service.js)) — quatre fonctions : `regenerateOffresPage()` (compteurs hero + bloc `<div id="offresList">` dans `offre.html`), `regenerateInfoPage()` (3 sections par catégorie dans `info.html`), `regenerateOffreDetail(id)` (un fichier par job), `regenerateArticleDetail(id)` (un fichier par article).

Le déclenchement est automatique sur tout `POST /api/admin/jobs/:id/publish`, `POST /api/admin/articles/:id/publish`, et leurs variantes update/delete. Tous les controllers admin appellent en `await ... .catch()` pour ne jamais bloquer la réponse à l'admin si une régénération échoue (un log warn est posé). Régénération manuelle possible via :

```bash
curl -sS -X POST http://localhost:3000/api/admin/regenerate-static \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"type":"all"}'
# types acceptés : all | offres | articles | job | article (les deux derniers exigent un id)
```

Sécurité : seul `role=ADMIN` peut atteindre ces endpoints. Si un marqueur HTML est introuvable dans le fichier source (ex : `<!-- OFFRES_LIST_START -->` retiré par erreur), le service log un warn et **n'écrit rien** plutôt que d'écrire un fichier corrompu. Le CSS, le hero, la nav, les scripts du `<head>` et tout le reste de la page restent strictement intacts à chaque régénération.

`references/` est gitignoré : la régénération se passe localement chez l'utilisateur (Express). Le repo public ne montre pas le résultat — c'est volontaire pour ne pas embarquer la copie du front legacy dans le portfolio.

## Installer et lancer

```bash
git clone https://github.com/williamh111/authifymepay-backend.git
cd authifymepay-backend

# Backend
npm install
cp .env.example .env
npx prisma migrate dev
npm run db:seed

# Dashboard admin
npm run admin:install
npm run admin:build

# Lancer
npm start
```

Puis :
- `http://localhost:3000/` — front public (si tu as un dossier `references/` local, sinon c'est vide)
- `http://localhost:3000/admin/` — dashboard admin

Pour développer le dashboard avec hot-reload, ouvre un deuxième terminal :

```bash
npm run admin:dev
# puis http://localhost:5173/admin/
```

Vite proxifie automatiquement `/api` et `/uploads` vers le backend sur `:3000`.

## Comptes de seed

Mot de passe commun : `Test1234!@` (10 caractères, 1 maj, 1 min, 1 chiffre, 1 spécial — conforme à la policy Zod).

- `admin@authifymepay.fr` → rôle ADMIN, accès dashboard complet
- `sophie.martin@example.com` → rôle CANDIDATE, profil Paie senior 8 ans
- `karim.benali@example.com` → rôle CANDIDATE, profil SIRH confirmé
- `contact.rh@capgemini-example.com` → rôle COMPANY, lié à Capgemini France

Pour tester le refus d'accès au dashboard (rôle ≠ ADMIN), connecte-toi avec Sophie ou Karim : tu devrais voir l'écran "403 - Accès refusé".

## Variables d'environnement

Tout est dans `.env.example`. Les deux secrets critiques sont `JWT_ACCESS_SECRET` et `JWT_REFRESH_SECRET`. En prod, les générer avec `openssl rand -base64 48`. Le `.env` réel est gitignoré.

## Le dossier `references/`

Tu ne le trouveras pas dans le repo — il est gitignoré. C'est une copie locale du front public d'AuthifyMe Pay (HTML/CSS/JS vanilla) que j'ai utilisée comme référence pour concevoir les shims compat. Si tu clones le repo pour tourner le projet, le backend marche quand même ; tu n'auras juste pas `http://localhost:3000/` qui sert la homepage. Le dashboard admin (`/admin`) et l'API (`/api`) fonctionnent indépendamment.

## Ce que j'ai volontairement laissé de côté

- **Pas de tests automatisés (Playwright, Vitest).** J'ai testé à la main avec `curl` à la fin de chaque étape (~60 tests HTTP au total, notés dans l'historique git). Pour un projet solo de portfolio j'ai préféré mettre l'énergie dans les features. Les tests viendront quand/si le projet quitte le statut portfolio.
- **Pas d'envoi d'email réel.** Les contacts sont persistés en DB, je log sur la console. Un worker Nodemailer ou Resend qui lit la table `Contact` viendra quand on en aura besoin — la plomberie est prête (champ `handled`, dashboard admin pour marquer traité).
- **Pas de parsing IA du CV.** Le champ `cvParsedData` existe dans le schéma Prisma, prêt à accueillir une extraction Claude API plus tard. Pour l'instant il reste `null`.
- **Refresh token stateless.** Pas de table `RefreshToken` en DB, donc pas de révocation côté serveur et pas de détection de réutilisation. J'ai quand même préparé un champ `tokenFamily` dans le payload JWT pour le jour où on ajoutera la rotation.
- **SQLite.** Pas un problème pour un cabinet avec 100 leads/mois. PostgreSQL en prod = 30 secondes de config.

## Structure du repo

```
authifymepay-backend/
├── src/                       backend Express
│   ├── routes/                déclarations de routes (7 fichiers)
│   ├── controllers/           handlers HTTP minces (7 fichiers)
│   ├── services/              logique métier (6 fichiers)
│   ├── middlewares/           auth, validate, rateLimit, upload, requireRole
│   ├── validation/            schémas Zod (5 fichiers)
│   ├── database/client.js     singleton Prisma Client
│   ├── constants/enums.js     source de vérité des enums
│   ├── utils/                 errors, mapping FR↔EN, ics, pagination
│   └── server.js              point d'entrée
├── prisma/
│   ├── schema.prisma          7 models avec onDelete: Cascade
│   ├── migrations/            2 migrations versionnées
│   └── seed.js                seed idempotent verbose
├── admin/                     dashboard React (Vite)
│   ├── src/
│   │   ├── pages/             Login, Dashboard, Appointments, Candidates, Contacts
│   │   ├── components/        Layout, Sidebar, Header, StatCard, DataTable, ...
│   │   ├── components/ui/     shadcn (button, table, dialog, select, switch, ...)
│   │   └── lib/               api axios, auth context, date, labels, utils
│   └── vite.config.js         base=/admin/, proxy /api + /uploads en dev
├── .env.example
├── .gitignore                 exclut .env, node_modules, dev.db, uploads, references, admin/dist
└── package.json               scripts: start, dev, db:seed, admin:install|dev|build
```

## Contexte

AuthifyMe Pay est le cabinet dirigé par mon père, Richard Hdayach. Je l'ai traité comme un vrai client : cahier des charges, validation par étapes, tests, documentation, formation utilisateur. Pour moi c'est à la fois un projet portfolio et une vraie mission livrée.

C'est mon premier projet backend de cette taille. J'ai travaillé en direction technique : Claude Code comme outil d'exécution, mais validation, tests et ré-architecture à chaque étape par moi. Tous les choix techniques — Prisma plutôt que TypeORM, shadcn 2 plutôt que 4, JS plutôt que TS, architecture en couches — sont les miens, avec justification dans les commits ou le code.

Je suis dev freelance débutant, spécialisé Node.js et IA. Si tu es recruteur ou prospect et que le projet t'intéresse, contacte-moi directement sur GitHub ou regarde le site du cabinet en prod : [authifymepay.fr](https://authifymepay.fr). (Note : la version en prod tourne encore sur l'ancien backend PHP. La migration est prévue quand le cabinet validera la bascule.)
