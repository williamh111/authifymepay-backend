/*
  Warnings:

  - You are about to drop the column `mobility` on the `Candidate` table. All the data in the column will be lost.
  - Added the required column `workMode` to the `Candidate` table without a default value. This is not possible if the table is not empty.

*/
-- CreateTable
CREATE TABLE "JobApplication" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "jobId" TEXT NOT NULL,
    "candidateId" TEXT,
    "email" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "phone" TEXT,
    "message" TEXT,
    "cvUrl" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "JobApplication_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "JobApplication_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "Candidate" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Contact" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "firstName" TEXT,
    "lastName" TEXT,
    "email" TEXT NOT NULL,
    "subject" TEXT,
    "message" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'GENERAL',
    "ip" TEXT,
    "handled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Candidate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "roleType" TEXT NOT NULL,
    "experienceYears" INTEGER NOT NULL,
    "salaryExpectedMin" INTEGER,
    "salaryExpectedMax" INTEGER,
    "salaryRangeRaw" TEXT,
    "workMode" TEXT NOT NULL,
    "locationPreference" TEXT,
    "availability" TEXT NOT NULL,
    "linkedin" TEXT,
    "pitch" TEXT,
    "currentPosition" TEXT,
    "contractTypes" TEXT,
    "levels" TEXT,
    "cvUrl" TEXT,
    "cvParsedData" JSONB,
    "consentRgpd" BOOLEAN NOT NULL,
    "consentDate" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Candidate_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Candidate" ("availability", "consentDate", "consentRgpd", "createdAt", "cvParsedData", "cvUrl", "experienceYears", "firstName", "id", "lastName", "phone", "roleType", "salaryExpectedMax", "salaryExpectedMin", "updatedAt", "userId") SELECT "availability", "consentDate", "consentRgpd", "createdAt", "cvParsedData", "cvUrl", "experienceYears", "firstName", "id", "lastName", "phone", "roleType", "salaryExpectedMax", "salaryExpectedMin", "updatedAt", "userId" FROM "Candidate";
DROP TABLE "Candidate";
ALTER TABLE "new_Candidate" RENAME TO "Candidate";
CREATE UNIQUE INDEX "Candidate_userId_key" ON "Candidate"("userId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
