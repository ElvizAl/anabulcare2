-- CreateEnum
CREATE TYPE "catGender" AS ENUM ('LAKI_LAKI', 'PEREMPUAN');

-- CreateEnum
CREATE TYPE "VaccineStatus" AS ENUM ('TIDAK_VAKSIN', 'VAKSIN');

-- CreateTable
CREATE TABLE "Cat" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "gender" "catGender" NOT NULL DEFAULT 'LAKI_LAKI',
    "birthDate" TIMESTAMP(3),
    "breed" TEXT,
    "vaccineStatus" "VaccineStatus" NOT NULL DEFAULT 'TIDAK_VAKSIN',
    "healthHistory" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "Cat_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Cat_userId_createdAt_idx" ON "Cat"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "Cat" ADD CONSTRAINT "Cat_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
