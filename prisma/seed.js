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
  AppointmentType,
  AppointmentStatus,
  ApplicationStatus,
  ContactType,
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
  const jobsData = [
    {
      companyId: capgemini.id,
      title: 'Chef de Projet SIRH',
      description:
        "Pilotage de projets d'implémentation SIRH chez des clients grands comptes. Cadrage, conduite du changement, coordination éditeur / intégrateur.",
      roleType: RoleType.SIRH,
      experienceRequired: '5-10 ans',
      salaryMin: 55000,
      salaryMax: 75000,
      location: 'Paris (IDF)',
      remoteAllowed: true,
      status: JobStatus.OPEN,
    },
    {
      companyId: capgemini.id,
      title: 'Consultant SIRH Workday',
      description:
        'Intégration et paramétrage Workday HCM / Payroll pour des clients internationaux. Recettes, formation utilisateurs, run post go-live.',
      roleType: RoleType.SIRH,
      experienceRequired: '3-7 ans',
      salaryMin: 50000,
      salaryMax: 70000,
      location: 'Paris (IDF) — télétravail possible',
      remoteAllowed: true,
      status: JobStatus.OPEN,
    },
    {
      companyId: monoprix.id,
      title: 'Responsable Paie & ADP',
      description:
        "Management d'une équipe de 5 gestionnaires paie. Périmètre multi-site de 4000 collaborateurs. Fiabilisation et automatisation des processus.",
      roleType: RoleType.PAIE,
      experienceRequired: '8+ ans',
      salaryMin: 60000,
      salaryMax: 80000,
      location: 'Paris 8e',
      remoteAllowed: false,
      status: JobStatus.OPEN,
    },
    {
      companyId: monoprix.id,
      title: 'Gestionnaire de Paie Junior',
      description:
        'Traitement de la paie mensuelle pour un périmètre de 300 collaborateurs. Gestion des absences, DSN, tableaux de bord.',
      roleType: RoleType.PAIE,
      experienceRequired: '1-3 ans',
      salaryMin: 32000,
      salaryMax: 38000,
      location: 'Clichy (92)',
      remoteAllowed: false,
      status: JobStatus.CLOSED,
    },
  ];

  const createdJobs = [];
  for (const data of jobsData) {
    const job = await prisma.job.create({ data });
    createdJobs.push(job);
    console.log(`✓ Offre "${job.title}" créée (id: ${job.id}, status: ${job.status})`);
  }
  const [jobChefSirh, , jobResponsablePaie] = createdJobs;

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

  // --- Récap ---------------------------------------------------------------
  console.log('');
  console.log(
    `🎉 Seed terminé. 1 admin, 3 candidats, 2 entreprises, ${createdJobs.length} jobs, 2 RDV, 2 candidatures, 2 contacts.`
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
