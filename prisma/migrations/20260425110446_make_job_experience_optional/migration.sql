-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Job" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL,
    "companyId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "missions" TEXT,
    "roleType" TEXT NOT NULL,
    "experienceRequired" TEXT,
    "level" TEXT,
    "contractType" TEXT,
    "salaryMin" INTEGER,
    "salaryMax" INTEGER,
    "salaryDisplay" TEXT,
    "location" TEXT NOT NULL,
    "remoteAllowed" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "publicationStatus" TEXT NOT NULL DEFAULT 'DRAFT',
    "publishedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Job_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Job" ("companyId", "contractType", "createdAt", "description", "experienceRequired", "id", "level", "location", "missions", "publicationStatus", "publishedAt", "remoteAllowed", "roleType", "salaryDisplay", "salaryMax", "salaryMin", "slug", "status", "title", "updatedAt") SELECT "companyId", "contractType", "createdAt", "description", "experienceRequired", "id", "level", "location", "missions", "publicationStatus", "publishedAt", "remoteAllowed", "roleType", "salaryDisplay", "salaryMax", "salaryMin", "slug", "status", "title", "updatedAt" FROM "Job";
DROP TABLE "Job";
ALTER TABLE "new_Job" RENAME TO "Job";
CREATE UNIQUE INDEX "Job_slug_key" ON "Job"("slug");
CREATE INDEX "Job_slug_idx" ON "Job"("slug");
CREATE INDEX "Job_publicationStatus_status_idx" ON "Job"("publicationStatus", "status");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
