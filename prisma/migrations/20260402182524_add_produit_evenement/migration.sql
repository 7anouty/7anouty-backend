-- CreateEnum
CREATE TYPE "EvenementProduit" AS ENUM ('NORMAL', 'RAMADAN', 'VENDREDI', 'EID_AL_FITR', 'EID_AL_ADHA', 'MOULOUD');

-- AlterTable
ALTER TABLE "PRODUIT" ADD COLUMN     "evenement" "EvenementProduit" NOT NULL DEFAULT 'NORMAL';
