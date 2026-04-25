// -----------------------------------------------------------------------------
// prisma/seed.js
// Script de seed : remplit la base avec des données de test réalistes.
//
// Exécution : `npm run db:seed` (ou `npx prisma db seed` grâce au bloc
// "prisma.seed" de package.json).
//
// Comportement : idempotent. Le script supprime d'abord toutes les tables
// (dans l'ordre inverse des clés étrangères) puis recrée proprement les
// données. On peut donc le relancer autant de fois qu'on veut.
// -----------------------------------------------------------------------------

'use strict';

const prisma = require('../src/database/client');
const { hashPassword } = require('../src/services/auth.service');
const {
  Role,
  RoleType,
  WorkMode,
  Availability,
  JobStatus,
  PublicationStatus,
  AppointmentType,
  AppointmentStatus,
  ApplicationStatus,
  ContactType,
  ArticleCategory,
} = require('../src/constants/enums');

// Mot de passe par défaut pour TOUS les users du seed.
// Conforme à la policy : 10 chars, 1 maj, 1 min, 1 chiffre, 1 spécial.
// À utiliser UNIQUEMENT pour les tests d'authentification manuels.
const SEED_PASSWORD = 'Test1234!@';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// Nettoie la base dans l'ordre inverse des dépendances FK pour éviter
// les erreurs "FOREIGN KEY constraint failed".
async function clearDatabase() {
  await prisma.jobApplication.deleteMany();
  await prisma.contact.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.article.deleteMany();
  await prisma.job.deleteMany();
  await prisma.candidate.deleteMany();
  await prisma.company.deleteMany();
  await prisma.user.deleteMany();
}

// Produit une date relative à maintenant, à une heure donnée.
function dateIn(days, hour = 10, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return d;
}

// ---------------------------------------------------------------------------
// Seed principal
// ---------------------------------------------------------------------------

async function main() {
  console.log('🧹  Nettoyage de la base...');
  await clearDatabase();
  console.log('');

  // On calcule le hash UNE fois (bcrypt rounds=12 prend ~250 ms) puis
  // on le réutilise pour tous les users du seed.
  const passwordHash = await hashPassword(SEED_PASSWORD);
  console.log(`🔐 Mot de passe de seed : "${SEED_PASSWORD}" (hashé bcrypt)`);
  console.log('');

  // --- Admin ---------------------------------------------------------------
  const admin = await prisma.user.create({
    data: { email: 'admin@authifymepay.fr', passwordHash, role: Role.ADMIN },
  });
  console.log(`✓ Admin créé : ${admin.email} (id: ${admin.id})`);

  // --- Candidats -----------------------------------------------------------
  const sophieUser = await prisma.user.create({
    data: { email: 'sophie.martin@example.com', passwordHash, role: Role.CANDIDATE },
  });
  const sophie = await prisma.candidate.create({
    data: {
      userId: sophieUser.id,
      firstName: 'Sophie',
      lastName: 'Martin',
      phone: '0612345678',
      roleType: RoleType.PAIE,
      experienceYears: 8,
      salaryExpectedMin: 55000,
      salaryExpectedMax: 70000,
      salaryRangeRaw: '55-70 k€ annuel brut',
      workMode: WorkMode.HYBRID,
      locationPreference: 'Paris, Île-de-France',
      availability: Availability.IMMEDIATE,
      linkedin: 'https://www.linkedin.com/in/sophie-martin-example',
      pitch:
        "Gestionnaire de paie senior, 8 ans d'expérience multi-convention (Syntec, Métallurgie). Appétence forte pour la digitalisation et la fiabilisation des processus DSN.",
      currentPosition: 'Responsable Paie',
      contractTypes: 'CDI',
      levels: 'Sénior, Manager',
      consentRgpd: true,
      consentDate: new Date(),
    },
  });
  console.log(`✓ Candidat Sophie Martin créé (id: ${sophie.id}, user: ${sophieUser.id})`);

  const karimUser = await prisma.user.create({
    data: { email: 'karim.benali@example.com', passwordHash, role: Role.CANDIDATE },
  });
  const karim = await prisma.candidate.create({
    data: {
      userId: karimUser.id,
      firstName: 'Karim',
      lastName: 'Benali',
      phone: '0678901234',
      roleType: RoleType.SIRH,
      experienceYears: 5,
      salaryExpectedMin: 60000,
      salaryExpectedMax: 80000,
      salaryRangeRaw: '60-80 k€',
      workMode: WorkMode.REMOTE,
      locationPreference: 'Full remote',
      availability: Availability.ONE_MONTH,
      pitch:
        "Consultant SIRH spécialisé Workday HCM / Payroll. Interventions sur projets multi-pays, conduite du changement et formation.",
      currentPosition: 'Consultant SIRH Workday',
      contractTypes: 'CDI, Freelance',
      levels: 'Confirmé',
      consentRgpd: true,
      consentDate: new Date(),
    },
  });
  console.log(`✓ Candidat Karim Benali créé (id: ${karim.id}, user: ${karimUser.id})`);

  // Léa : candidature spontanée sans compte utilisateur.
  const lea = await prisma.candidate.create({
    data: {
      firstName: 'Léa',
      lastName: 'Dubois',
      phone: '0623456789',
      roleType: RoleType.RH,
      experienceYears: 3,
      workMode: WorkMode.FLEX,
      locationPreference: 'France entière',
      availability: Availability.ON_OPPORTUNITY,
      pitch: "Chargée RH généraliste, à l'écoute du marché pour un poste à forte dimension transverse.",
      currentPosition: 'Chargée RH',
      contractTypes: 'CDI',
      levels: 'Junior, Confirmé',
      consentRgpd: true,
      consentDate: new Date(),
    },
  });
  console.log(`✓ Candidat Léa Dubois créé sans compte User — spontanée (id: ${lea.id})`);

  // --- Entreprises ---------------------------------------------------------
  const capgeminiUser = await prisma.user.create({
    data: {
      email: 'contact.rh@capgemini-example.com',
      passwordHash,
      role: Role.COMPANY,
    },
  });
  const capgemini = await prisma.company.create({
    data: {
      userId: capgeminiUser.id,
      companyName: 'Capgemini France',
      siret: '33056826200672',
      sector: 'Conseil en SIRH',
      contactName: 'Marie Lefèvre',
      contactPhone: '0145789123',
    },
  });
  console.log(`✓ Entreprise Capgemini France créée (id: ${capgemini.id}, user: ${capgeminiUser.id})`);

  const monoprix = await prisma.company.create({
    data: {
      companyName: 'Groupe Monoprix',
      siret: '55203867800018',
      sector: 'Grande distribution',
      contactName: 'Pierre Moreau',
      contactPhone: '0141567890',
    },
  });
  console.log(`✓ Entreprise Groupe Monoprix créée sans compte User (id: ${monoprix.id})`);

  // --- Offres d'emploi -----------------------------------------------------
  // Les 5 offres correspondent à celles affichées en dur sur references/offre.html.
  // Toutes en publicationStatus=PUBLISHED + status=OPEN sauf la junior (qui
  // était CLOSED dans le seed historique).
  const jobsData = [
    {
      slug: 'gestionnaire-paie-senior',
      companyId: null,
      title: 'Gestionnaire Paie Senior (H/F)',
      description:
        "Entreprise confidentielle (+1 000 salariés) en pleine transformation SIRH recherche son/sa Gestionnaire Paie Senior pour piloter la paie de A à Z sur un périmètre stratégique et participer activement au projet de migration de Sage vers Silae, avec une double paie transitoire sur 3 mois.",
      missions: [
        'Piloter la paie complète : collecte, contrôle et calcul des bulletins',
        'Participer à la migration Sage → Silae et piloter la double paie transitoire',
        'Gérer les situations spécifiques (temps partiel, maladie LD, AT/MP, invalidité)',
        'Assurer les déclarations sociales et la conformité légale',
        "Être force de proposition sur l'optimisation des process paie",
        'Collaborer étroitement avec les équipes Finance et RH',
      ].join('\n'),
      profile: [
        'Formation Bac+2 à Bac+5 en RH, Comptabilité ou Gestion',
        "5 ans minimum d'expérience en paie complète",
        'Expérience confirmée en environnement de plus de 1 000 salariés',
        'Expertise de la législation sociale et des conventions collectives',
        "Maîtrise d'un SIRH (Workday apprécié)",
        'Connaissance de Sage et/ou Silae : un vrai atout',
      ].join('\n'),
      keyPoints: [
        'Autonomie et capacité à gérer un périmètre complet sans supervision directe',
        'Rigueur et sens du détail, indispensables sur ce volume de paies',
        'Excellent relationnel pour collaborer avec Finance, RH et les collaborateurs',
        "Force de proposition sur l'optimisation des process paie",
        'Appétence pour les projets de transformation SIRH',
      ].join('\n'),
      whyJoin: [
        'Un poste à fort impact sur un périmètre stratégique',
        'Un environnement en pleine transformation, stimulant et évolutif',
        'Un projet structurant de migration SIRH (Sage → Silae)',
        'Télétravail partiel, rémunération attractive et avantages associés',
      ].join('\n'),
      roleType: RoleType.PAIE,
      experienceRequired: '5+ ans',
      level: 'Senior',
      contractType: 'CDI — Cadre',
      salaryMin: 42000,
      salaryMax: 45000,
      salaryDisplay: '42-45 k€ annuel',
      location: 'Paris — Télétravail partiel',
      remoteAllowed: true,
      status: JobStatus.OPEN,
      publicationStatus: PublicationStatus.PUBLISHED,
      publishedAt: new Date(),
    },
    {
      slug: 'gestionnaire-paie-junior',
      companyId: null,
      title: 'Gestionnaire Paie Junior (H/F)',
      description:
        "Poste tremplin pour gestionnaire de paie en début de carrière souhaitant monter en compétences sur des conventions complexes. Accompagnement par des experts seniors et exposition à un projet SIRH d'envergure.",
      missions: [
        'Préparation et contrôle des bulletins de paie',
        'Saisie des éléments variables (absences, primes, avantages)',
        'Gestion des arrêts maladie et IJSS',
        'Participation aux déclarations sociales',
        'Support aux collaborateurs sur leurs questions paie',
      ].join('\n'),
      roleType: RoleType.PAIE,
      experienceRequired: '0-3 ans',
      level: 'Junior',
      contractType: 'CDI',
      salaryMin: 30000,
      salaryMax: 38000,
      salaryDisplay: '30-38 k€ annuel',
      location: 'Paris — Télétravail partiel',
      remoteAllowed: true,
      status: JobStatus.OPEN,
      publicationStatus: PublicationStatus.PUBLISHED,
      publishedAt: new Date(),
    },
    {
      slug: 'responsable-paie-adp',
      companyId: null,
      title: 'Responsable Paie & ADP (H/F)',
      description:
        "Groupe retail (+3 000 salariés) recherche son/sa Responsable Paie & ADP pour piloter une équipe de 3 gestionnaires sur un volume de 600 paies/mois. Rôle stratégique avec dimension management et conduite de projets de transformation.",
      missions: [
        "Manager une équipe de 3 gestionnaires de paie",
        '600 paies/mois sur périmètre multi-établissements',
        'Sécuriser la conformité réglementaire et les contrôles URSSAF',
        'Piloter les projets paie (SIRH, contrôles, automatisation)',
        'Être le référent paie pour la direction et les partenaires sociaux',
      ].join('\n'),
      roleType: RoleType.PAIE,
      experienceRequired: '8+ ans',
      level: 'Manager',
      contractType: 'CDI — Cadre',
      salaryMin: 55000,
      salaryMax: 70000,
      salaryDisplay: '55-70 k€ annuel',
      location: 'Paris 8e',
      remoteAllowed: false,
      status: JobStatus.OPEN,
      publicationStatus: PublicationStatus.PUBLISHED,
      publishedAt: new Date(),
    },
    {
      slug: 'chef-projet-sirh',
      companyId: capgemini.id,
      title: 'Chef de Projet SIRH (H/F)',
      description:
        "Cabinet de conseil de premier plan recherche son/sa Chef de Projet SIRH pour piloter le déploiement Workday sur un périmètre international (8 000 collaborateurs, 12 pays). Rôle complet : cadrage, conduite du changement, coordination éditeur / intégrateur.",
      missions: [
        "Piloter le déploiement Workday HCM/Payroll multi-pays",
        "Coordonner les workshops fonctionnels avec les key-users métier",
        'Animer les comités projet et les arbitrages avec la direction',
        'Garantir le respect du planning, du budget et de la qualité',
        'Conduite du changement : formation, documentation, accompagnement',
      ].join('\n'),
      roleType: RoleType.SIRH,
      experienceRequired: '5-10 ans',
      level: 'Projet',
      contractType: 'CDI — Cadre',
      salaryMin: 65000,
      salaryMax: 85000,
      salaryDisplay: '65-85 k€ annuel',
      location: 'Lyon',
      remoteAllowed: true,
      status: JobStatus.OPEN,
      publicationStatus: PublicationStatus.PUBLISHED,
      publishedAt: new Date(),
    },
    {
      slug: 'drh-adjoint',
      companyId: null,
      title: 'DRH Adjoint(e) (H/F)',
      description:
        "PME tech en hyper-croissance (350 salariés) recherche son/sa DRH Adjoint(e) pour structurer la fonction RH et accompagner le scale-up. Rôle généraliste avec forte dimension stratégique et opérationnelle (CSE, GPEC, SIRH, recrutement).",
      missions: [
        'Structurer les processus RH et la politique de rémunération',
        'Animer les relations avec le CSE et les partenaires sociaux',
        'Piloter la GPEC et le développement des talents',
        'Déployer un nouveau SIRH (choix, intégration, conduite du changement)',
        "Accompagner les managers sur l'ensemble du cycle de vie du collaborateur",
      ].join('\n'),
      roleType: RoleType.RH,
      experienceRequired: '10+ ans',
      level: 'Direction',
      contractType: 'CDI — Cadre Dirigeant',
      salaryMin: 75000,
      salaryMax: 95000,
      salaryDisplay: '75-95 k€ annuel',
      location: 'Bordeaux',
      remoteAllowed: false,
      status: JobStatus.OPEN,
      publicationStatus: PublicationStatus.PUBLISHED,
      publishedAt: new Date(),
    },
  ];

  const createdJobs = [];
  for (const data of jobsData) {
    const job = await prisma.job.create({ data });
    createdJobs.push(job);
    console.log(
      `✓ Offre "${job.title}" créée (slug: ${job.slug}, ${job.publicationStatus})`
    );
  }
  // jobChefSirh + jobResponsablePaie référencés plus bas pour les JobApplication.
  const jobChefSirh = createdJobs.find((j) => j.slug === 'chef-projet-sirh');
  const jobResponsablePaie = createdJobs.find((j) => j.slug === 'responsable-paie-adp');

  // --- Rendez-vous ---------------------------------------------------------
  const rdvSophie = await prisma.appointment.create({
    data: {
      userId: sophieUser.id,
      type: AppointmentType.PHONE,
      scheduledAt: dateIn(3, 10, 0),
      durationMinutes: 30,
      status: AppointmentStatus.CONFIRMED,
      notes: 'Premier échange pour cadrer la recherche de Sophie.',
    },
  });
  console.log(
    `✓ RDV Sophie (PHONE, ${rdvSophie.scheduledAt.toISOString()}, ${rdvSophie.durationMinutes}min, ${rdvSophie.status}) créé (id: ${rdvSophie.id})`
  );

  const rdvCapgemini = await prisma.appointment.create({
    data: {
      userId: capgeminiUser.id,
      type: AppointmentType.VIDEO,
      scheduledAt: dateIn(6, 14, 0),
      durationMinutes: 45,
      status: AppointmentStatus.SCHEDULED,
      notes: 'Brief du poste "Chef de Projet SIRH".',
    },
  });
  console.log(
    `✓ RDV Capgemini (VIDEO, ${rdvCapgemini.scheduledAt.toISOString()}, ${rdvCapgemini.durationMinutes}min, ${rdvCapgemini.status}) créé (id: ${rdvCapgemini.id})`
  );

  // --- Candidatures aux offres (JobApplication) ----------------------------
  const appSophie = await prisma.jobApplication.create({
    data: {
      jobId: jobResponsablePaie.id,
      candidateId: sophie.id,
      email: sophieUser.email,
      firstName: sophie.firstName,
      lastName: sophie.lastName,
      phone: sophie.phone,
      message: 'Très intéressée par le challenge de management d\'équipe et de fiabilisation.',
      status: ApplicationStatus.PENDING,
    },
  });
  console.log(`✓ JobApplication Sophie → "Responsable Paie & ADP" créée (id: ${appSophie.id})`);

  const appAnon = await prisma.jobApplication.create({
    data: {
      jobId: jobChefSirh.id,
      email: 'jean.durand@example.com',
      firstName: 'Jean',
      lastName: 'Durand',
      phone: '0611223344',
      message: 'Candidature spontanée. Profil Chef de Projet SIRH, expérience 6 ans.',
      status: ApplicationStatus.PENDING,
    },
  });
  console.log(`✓ JobApplication anonyme → "Chef de Projet SIRH" créée (id: ${appAnon.id})`);

  // --- Contacts ------------------------------------------------------------
  const contactGeneral = await prisma.contact.create({
    data: {
      firstName: 'Olivier',
      lastName: 'Petit',
      email: 'olivier.petit@example.com',
      subject: 'Demande de rendez-vous',
      message: 'Bonjour, je souhaiterais échanger sur une recherche de Responsable SIRH.',
      type: ContactType.GENERAL,
    },
  });
  console.log(`✓ Contact "${contactGeneral.subject}" créé (id: ${contactGeneral.id})`);

  const contactNewsletter = await prisma.contact.create({
    data: {
      email: 'curieux@example.com',
      subject: 'Nouvelle inscription newsletter',
      message: 'Nouvel abonné à la newsletter AuthifyMe Pay : curieux@example.com',
      type: ContactType.NEWSLETTER,
    },
  });
  console.log(`✓ Contact newsletter créé (id: ${contactNewsletter.id})`);

  // --- Articles -----------------------------------------------------------
  // 6 articles tests, mix Paie/RH/SIRH, tous publiés.
  const articlesData = [
    {
      slug: 'smic-2026',
      title: 'SMIC 2026 : revalorisation à 12,02 € brut de l\'heure',
      category: ArticleCategory.PAIE,
      tag: 'SMIC',
      excerpt:
        "Au 1er janvier 2026, le SMIC horaire brut passe à 12,02 €, soit une hausse de +1,18 % (décret n°2025-1228 du 17 décembre 2025). Le SMIC mensuel brut atteint 1 823,03 €. Ce qu'il faut mettre à jour dans vos outils dès la première paie de janvier.",
      content:
        '<h2>Les nouveaux montants au 1er janvier 2026</h2><p>Le SMIC horaire brut est revalorisé à <strong>12,02 €</strong> au 1er janvier 2026 (+1,18 %).</p><ul><li>SMIC mensuel brut : 1 823,03 €</li><li>SMIC annuel brut : 21 876,36 €</li></ul><h2>À mettre à jour dans vos outils</h2><p>Pensez à reparamétrer vos logiciels de paie avant la clôture de janvier.</p>',
      readingTime: 5,
    },
    {
      slug: 'dsn-v5',
      title: 'DSN V5 : ce qui change en 2026',
      category: ArticleCategory.PAIE,
      tag: 'DSN',
      excerpt:
        "La nouvelle norme DSN V5 entre en vigueur en 2026. Nouveaux blocs, nouveaux contrôles URSSAF, nouveau format de fichier. On vous résume les principales évolutions et les pièges à éviter pour rester conformes.",
      content:
        '<h2>Les nouveautés DSN V5</h2><p>La V5 introduit de nouveaux blocs déclaratifs et renforce les contrôles automatisés côté URSSAF.</p><h3>Évolutions principales</h3><ul><li>Nouveaux blocs sur les avantages en nature</li><li>Contrôles renforcés sur les bases assujetties</li><li>Format de fichier ajusté</li></ul>',
      readingTime: 7,
    },
    {
      slug: 'pass-2026',
      title: 'Plafond de la Sécurité Sociale 2026 : nouvelles valeurs',
      category: ArticleCategory.PAIE,
      tag: 'PASS',
      excerpt:
        "Le PASS 2026 est fixé à 47 100 € annuels. Tous les seuils dérivés (PMSS, plafond journalier, etc.) sont revus en conséquence. Notre tableau récapitulatif pour vos paies de janvier.",
      content:
        '<h2>PASS 2026</h2><p>Plafond annuel de la Sécurité Sociale fixé à <strong>47 100 €</strong>.</p><ul><li>PMSS (mensuel) : 3 925 €</li><li>Plafond journalier : 216 €</li></ul>',
      readingTime: 4,
    },
    {
      slug: 'index-egalite-2026',
      title: 'Index égalité 2026 : nouveau seuil de 85 points',
      category: ArticleCategory.RH,
      tag: 'Index égalité',
      excerpt:
        "À partir de 2026, les entreprises de plus de 50 salariés doivent atteindre 85 points sur l'Index égalité (au lieu de 75). Pénalités financières en cas de non-conformité après 3 ans. Comment se mettre à niveau.",
      content:
        '<h2>Le nouveau seuil de 85 points</h2><p>Le décret du 5 novembre 2025 relève le seuil minimum de l\'Index égalité à <strong>85 points</strong>.</p><h3>Plan d\'action</h3><ol><li>Auditer les écarts de rémunération</li><li>Mettre en place un plan de rattrapage</li><li>Communiquer les indicateurs au CSE</li></ol>',
      readingTime: 6,
    },
    {
      slug: 'connecteurs-sirh-certifies',
      title: 'Connecteurs SIRH certifiés : la nouvelle norme AFNOR',
      category: ArticleCategory.SIRH,
      tag: 'Certification',
      excerpt:
        "AFNOR publie la norme NF Z80-001 sur l'interopérabilité des connecteurs SIRH. Workday, SAP SuccessFactors, Cornerstone : qui est conforme, qui ne l'est pas, et pourquoi ça change vos appels d'offres.",
      content:
        '<h2>La norme NF Z80-001</h2><p>Premier référentiel français sur l\'<strong>interopérabilité des connecteurs SIRH</strong>.</p><p>La conformité devient un critère discriminant dans les appels d\'offres publics et privés.</p>',
      readingTime: 8,
    },
    {
      slug: 'agents-ia-sirh',
      title: 'Agents IA dans les SIRH : 5 cas d\'usage qui marchent vraiment',
      category: ArticleCategory.SIRH,
      tag: 'IA',
      excerpt:
        "Au-delà du buzz, voici 5 cas d'usage concrets d'agents IA déjà déployés en production dans des SIRH français : extraction CV, qualification candidat, génération de fiches de poste, suivi DSN, support RH self-service.",
      content:
        '<h2>Cinq cas d\'usage en production</h2><ol><li><strong>Extraction CV</strong> : passage de 20 min à 30 sec par profil</li><li><strong>Qualification candidat</strong> : pré-screening conversationnel</li><li><strong>Génération de fiches de poste</strong></li><li><strong>Suivi DSN</strong> : détection d\'anomalies</li><li><strong>Support RH self-service</strong></li></ol>',
      readingTime: 9,
    },
  ];

  let articleCount = 0;
  for (const data of articlesData) {
    const article = await prisma.article.create({
      data: {
        ...data,
        status: PublicationStatus.PUBLISHED,
        publishedAt: new Date(),
        authorId: admin.id,
      },
    });
    articleCount += 1;
    console.log(
      `✓ Article "${article.title.slice(0, 50)}…" créé (slug: ${article.slug}, ${article.category})`
    );
  }

  // --- Récap ---------------------------------------------------------------
  console.log('');
  console.log(
    `🎉 Seed terminé. 1 admin, 3 candidats, 2 entreprises, ${createdJobs.length} jobs, 2 RDV, 2 candidatures, 2 contacts, ${articleCount} articles.`
  );
  console.log(`🔐 Mot de passe commun pour tester /api/auth/login : ${SEED_PASSWORD}`);
}

main()
  .catch((err) => {
    console.error('[SEED] Erreur :', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
