/*
  Warnings:

  - The primary key for the `CADDIE` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The primary key for the `CLIENT` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to drop the column `listeAchats` on the `CLIENT` table. All the data in the column will be lost.
  - You are about to drop the column `vectorEmbeddings` on the `CLIENT` table. All the data in the column will be lost.
  - The `allergies` column on the `CLIENT` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `CLIENT_CADDIE` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The primary key for the `CLIENT_LISTACHATS` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The primary key for the `EMPLOYE` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The primary key for the `GERANT` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to drop the column `role` on the `GERANT` table. All the data in the column will be lost.
  - The primary key for the `LISTACHATS` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The primary key for the `NOTIFICATION` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The primary key for the `NOTIFICATION_OFFRE` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The primary key for the `OFFRE` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `tauxReduction` on the `OFFRE` table. The data in that column could be lost. The data in that column will be cast from `Decimal(5,2)` to `DoublePrecision`.
  - You are about to alter the column `prixPromo` on the `OFFRE` table. The data in that column could be lost. The data in that column will be cast from `Decimal(10,2)` to `DoublePrecision`.
  - You are about to drop the column `poidsTotal` on the `PANIER` table. All the data in the column will be lost.
  - You are about to alter the column `prixP` on the `PRODUIT` table. The data in that column could be lost. The data in that column will be cast from `Decimal(10,2)` to `DoublePrecision`.
  - You are about to alter the column `poids` on the `PRODUIT` table. The data in that column could be lost. The data in that column will be cast from `Decimal(10,3)` to `DoublePrecision`.
  - The `ingredients` column on the `PRODUIT` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `vectorEmbeddingsP` column on the `PRODUIT` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The primary key for the `PRODUIT_OFFRE` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The primary key for the `PRODUIT_PANIER` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to alter the column `prixUnitaire` on the `PRODUIT_PANIER` table. The data in that column could be lost. The data in that column will be cast from `Decimal(10,2)` to `DoublePrecision`.
  - The primary key for the `RECOMMANDATION` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The primary key for the `RECOMMANDATION_PRODUIT` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to drop the column `methodePaiement` on the `RECU` table. All the data in the column will be lost.
  - You are about to drop the column `prixTotal` on the `RECU` table. All the data in the column will be lost.
  - The primary key for the `UTILISATEUR` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - A unique constraint covering the columns `[idCaddie]` on the table `PANIER` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[idProduit,idPanier]` on the table `PRODUIT_PANIER` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[idPanier]` on the table `RECU_PANIER` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `idGerant` to the `EMPLOYE` table without a default value. This is not possible if the table is not empty.
  - Changed the type of `poste` on the `EMPLOYE` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `type` on the `NOTIFICATION` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Added the required column `poidsTotale` to the `PANIER` table without a default value. This is not possible if the table is not empty.
  - Added the required column `idGerant` to the `PRODUIT` table without a default value. This is not possible if the table is not empty.
  - Changed the type of `rayon` on the `PRODUIT` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `type` on the `PRODUIT` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Added the required column `methodeDePaiement` to the `RECU` table without a default value. This is not possible if the table is not empty.
  - Added the required column `prix_total` to the `RECU` table without a default value. This is not possible if the table is not empty.
  - Made the column `numTelephone` on table `UTILISATEUR` required. This step will fail if there are existing NULL values in that column.

*/
-- CreateEnum
CREATE TYPE "Poste" AS ENUM ('Agent De securite', 'Caissier', 'Responsable de rayon');

-- CreateEnum
CREATE TYPE "Emplacement" AS ENUM ('C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9');

-- CreateEnum
CREATE TYPE "MethodeDePaiement" AS ENUM ('Carte De Credit', 'Carte Fidelite');

-- CreateEnum
CREATE TYPE "Composants" AS ENUM ('Eau', 'Sucre', 'Arome', 'Colorant');

-- CreateEnum
CREATE TYPE "Famille" AS ENUM ('produits laitier', 'electronique', 'bricolage', 'gardinage');

-- CreateEnum
CREATE TYPE "TypeNotif" AS ENUM ('Succes', 'Fail', 'Recommendation');

-- DropForeignKey
ALTER TABLE "CLIENT" DROP CONSTRAINT "CLIENT_idUtilisateur_fkey";

-- DropForeignKey
ALTER TABLE "CLIENT_CADDIE" DROP CONSTRAINT "CLIENT_CADDIE_idCaddie_fkey";

-- DropForeignKey
ALTER TABLE "CLIENT_CADDIE" DROP CONSTRAINT "CLIENT_CADDIE_idClient_fkey";

-- DropForeignKey
ALTER TABLE "CLIENT_LISTACHATS" DROP CONSTRAINT "CLIENT_LISTACHATS_idClient_fkey";

-- DropForeignKey
ALTER TABLE "CLIENT_LISTACHATS" DROP CONSTRAINT "CLIENT_LISTACHATS_idList_fkey";

-- DropForeignKey
ALTER TABLE "EMPLOYE" DROP CONSTRAINT "EMPLOYE_idUtilisateur_fkey";

-- DropForeignKey
ALTER TABLE "GERANT" DROP CONSTRAINT "GERANT_idUtilisateur_fkey";

-- DropForeignKey
ALTER TABLE "NOTIFICATION" DROP CONSTRAINT "NOTIFICATION_idClient_fkey";

-- DropForeignKey
ALTER TABLE "NOTIFICATION_OFFRE" DROP CONSTRAINT "NOTIFICATION_OFFRE_idNotif_fkey";

-- DropForeignKey
ALTER TABLE "NOTIFICATION_OFFRE" DROP CONSTRAINT "NOTIFICATION_OFFRE_idOffre_fkey";

-- DropForeignKey
ALTER TABLE "PANIER" DROP CONSTRAINT "PANIER_idClient_fkey";

-- DropForeignKey
ALTER TABLE "PRODUIT_OFFRE" DROP CONSTRAINT "PRODUIT_OFFRE_idOffre_fkey";

-- DropForeignKey
ALTER TABLE "RECOMMANDATION" DROP CONSTRAINT "RECOMMANDATION_idClient_fkey";

-- DropForeignKey
ALTER TABLE "RECOMMANDATION_PRODUIT" DROP CONSTRAINT "RECOMMANDATION_PRODUIT_idRec_fkey";

-- AlterTable
ALTER TABLE "CADDIE" DROP CONSTRAINT "CADDIE_pkey",
ALTER COLUMN "idCaddie" DROP DEFAULT,
ALTER COLUMN "idCaddie" SET DATA TYPE TEXT,
ADD CONSTRAINT "CADDIE_pkey" PRIMARY KEY ("idCaddie");
DROP SEQUENCE "CADDIE_idCaddie_seq";

-- AlterTable
ALTER TABLE "CLIENT" DROP CONSTRAINT "CLIENT_pkey",
DROP COLUMN "listeAchats",
DROP COLUMN "vectorEmbeddings",
ADD COLUMN     "listAchats" JSONB,
ADD COLUMN     "vectorEmbeddingsC" DOUBLE PRECISION[],
ALTER COLUMN "idClient" DROP DEFAULT,
ALTER COLUMN "idClient" SET DATA TYPE TEXT,
ALTER COLUMN "idUtilisateur" SET DATA TYPE TEXT,
DROP COLUMN "allergies",
ADD COLUMN     "allergies" "Composants"[],
ADD CONSTRAINT "CLIENT_pkey" PRIMARY KEY ("idClient");
DROP SEQUENCE "CLIENT_idClient_seq";

-- AlterTable
ALTER TABLE "CLIENT_CADDIE" DROP CONSTRAINT "CLIENT_CADDIE_pkey",
ALTER COLUMN "idClient" SET DATA TYPE TEXT,
ALTER COLUMN "idCaddie" SET DATA TYPE TEXT,
ADD CONSTRAINT "CLIENT_CADDIE_pkey" PRIMARY KEY ("idClient", "idCaddie");

-- AlterTable
ALTER TABLE "CLIENT_LISTACHATS" DROP CONSTRAINT "CLIENT_LISTACHATS_pkey",
ALTER COLUMN "idClient" SET DATA TYPE TEXT,
ALTER COLUMN "idList" SET DATA TYPE TEXT,
ADD CONSTRAINT "CLIENT_LISTACHATS_pkey" PRIMARY KEY ("idClient", "idList");

-- AlterTable
ALTER TABLE "EMPLOYE" DROP CONSTRAINT "EMPLOYE_pkey",
ADD COLUMN     "idGerant" TEXT NOT NULL,
ALTER COLUMN "idEmploye" DROP DEFAULT,
ALTER COLUMN "idEmploye" SET DATA TYPE TEXT,
ALTER COLUMN "idUtilisateur" SET DATA TYPE TEXT,
DROP COLUMN "poste",
ADD COLUMN     "poste" "Poste" NOT NULL,
ADD CONSTRAINT "EMPLOYE_pkey" PRIMARY KEY ("idEmploye");
DROP SEQUENCE "EMPLOYE_idEmploye_seq";

-- AlterTable
ALTER TABLE "GERANT" DROP CONSTRAINT "GERANT_pkey",
DROP COLUMN "role",
ALTER COLUMN "idGerant" DROP DEFAULT,
ALTER COLUMN "idGerant" SET DATA TYPE TEXT,
ALTER COLUMN "idUtilisateur" SET DATA TYPE TEXT,
ADD CONSTRAINT "GERANT_pkey" PRIMARY KEY ("idGerant");
DROP SEQUENCE "GERANT_idGerant_seq";

-- AlterTable
ALTER TABLE "LISTACHATS" DROP CONSTRAINT "LISTACHATS_pkey",
ALTER COLUMN "idList" DROP DEFAULT,
ALTER COLUMN "idList" SET DATA TYPE TEXT,
ADD CONSTRAINT "LISTACHATS_pkey" PRIMARY KEY ("idList");
DROP SEQUENCE "LISTACHATS_idList_seq";

-- AlterTable
ALTER TABLE "NOTIFICATION" DROP CONSTRAINT "NOTIFICATION_pkey",
ALTER COLUMN "idNotif" DROP DEFAULT,
ALTER COLUMN "idNotif" SET DATA TYPE TEXT,
ALTER COLUMN "idClient" SET DATA TYPE TEXT,
ALTER COLUMN "titre" SET DATA TYPE TEXT,
DROP COLUMN "type",
ADD COLUMN     "type" "TypeNotif" NOT NULL,
ALTER COLUMN "dateNotif" DROP DEFAULT,
ALTER COLUMN "dateNotif" SET DATA TYPE DATE,
ADD CONSTRAINT "NOTIFICATION_pkey" PRIMARY KEY ("idNotif");
DROP SEQUENCE "NOTIFICATION_idNotif_seq";

-- AlterTable
ALTER TABLE "NOTIFICATION_OFFRE" DROP CONSTRAINT "NOTIFICATION_OFFRE_pkey",
ALTER COLUMN "idNotif" SET DATA TYPE TEXT,
ALTER COLUMN "idOffre" SET DATA TYPE TEXT,
ADD CONSTRAINT "NOTIFICATION_OFFRE_pkey" PRIMARY KEY ("idNotif", "idOffre");

-- AlterTable
ALTER TABLE "OFFRE" DROP CONSTRAINT "OFFRE_pkey",
ALTER COLUMN "idOffre" DROP DEFAULT,
ALTER COLUMN "idOffre" SET DATA TYPE TEXT,
ALTER COLUMN "tauxReduction" DROP NOT NULL,
ALTER COLUMN "tauxReduction" SET DATA TYPE DOUBLE PRECISION,
ALTER COLUMN "prixPromo" DROP NOT NULL,
ALTER COLUMN "prixPromo" SET DATA TYPE DOUBLE PRECISION,
ADD CONSTRAINT "OFFRE_pkey" PRIMARY KEY ("idOffre");
DROP SEQUENCE "OFFRE_idOffre_seq";

-- AlterTable
ALTER TABLE "PANIER" DROP COLUMN "poidsTotal",
ADD COLUMN     "idCaddie" TEXT,
ADD COLUMN     "poidsTotale" DOUBLE PRECISION NOT NULL,
ALTER COLUMN "idClient" SET DATA TYPE TEXT;

-- AlterTable
ALTER TABLE "PRODUIT" ADD COLUMN     "idGerant" TEXT NOT NULL,
ALTER COLUMN "nomProduit" SET DATA TYPE TEXT,
ALTER COLUMN "barcodeP" SET DATA TYPE TEXT,
ALTER COLUMN "prixP" SET DATA TYPE DOUBLE PRECISION,
ALTER COLUMN "imageP" SET DATA TYPE TEXT,
ALTER COLUMN "poids" SET DATA TYPE DOUBLE PRECISION,
DROP COLUMN "rayon",
ADD COLUMN     "rayon" "Emplacement" NOT NULL,
DROP COLUMN "type",
ADD COLUMN     "type" "Famille" NOT NULL,
DROP COLUMN "ingredients",
ADD COLUMN     "ingredients" "Composants"[],
DROP COLUMN "vectorEmbeddingsP",
ADD COLUMN     "vectorEmbeddingsP" DOUBLE PRECISION[];

-- AlterTable
ALTER TABLE "PRODUIT_OFFRE" DROP CONSTRAINT "PRODUIT_OFFRE_pkey",
ALTER COLUMN "idOffre" SET DATA TYPE TEXT,
ADD CONSTRAINT "PRODUIT_OFFRE_pkey" PRIMARY KEY ("idProduit", "idOffre");

-- AlterTable
ALTER TABLE "PRODUIT_PANIER" DROP CONSTRAINT "PRODUIT_PANIER_pkey",
ALTER COLUMN "idProduitPanier" DROP DEFAULT,
ALTER COLUMN "idProduitPanier" SET DATA TYPE TEXT,
ALTER COLUMN "prixUnitaire" SET DATA TYPE DOUBLE PRECISION,
ADD CONSTRAINT "PRODUIT_PANIER_pkey" PRIMARY KEY ("idProduitPanier");
DROP SEQUENCE "PRODUIT_PANIER_idProduitPanier_seq";

-- AlterTable
ALTER TABLE "RECOMMANDATION" DROP CONSTRAINT "RECOMMANDATION_pkey",
ALTER COLUMN "idRec" DROP DEFAULT,
ALTER COLUMN "idRec" SET DATA TYPE TEXT,
ALTER COLUMN "idClient" SET DATA TYPE TEXT,
ADD CONSTRAINT "RECOMMANDATION_pkey" PRIMARY KEY ("idRec");
DROP SEQUENCE "RECOMMANDATION_idRec_seq";

-- AlterTable
ALTER TABLE "RECOMMANDATION_PRODUIT" DROP CONSTRAINT "RECOMMANDATION_PRODUIT_pkey",
ALTER COLUMN "idRec" SET DATA TYPE TEXT,
ADD CONSTRAINT "RECOMMANDATION_PRODUIT_pkey" PRIMARY KEY ("idRec", "idProduit");

-- AlterTable
ALTER TABLE "RECU" DROP COLUMN "methodePaiement",
DROP COLUMN "prixTotal",
ADD COLUMN     "methodeDePaiement" "MethodeDePaiement" NOT NULL,
ADD COLUMN     "prix_total" DOUBLE PRECISION NOT NULL,
ALTER COLUMN "numRecu" SET DATA TYPE TEXT,
ALTER COLUMN "idTransaction" SET DATA TYPE TEXT;

-- AlterTable
ALTER TABLE "UTILISATEUR" DROP CONSTRAINT "UTILISATEUR_pkey",
ALTER COLUMN "idUtilisateur" DROP DEFAULT,
ALTER COLUMN "idUtilisateur" SET DATA TYPE TEXT,
ALTER COLUMN "nom" SET DATA TYPE TEXT,
ALTER COLUMN "prenom" SET DATA TYPE TEXT,
ALTER COLUMN "email" SET DATA TYPE TEXT,
ALTER COLUMN "numTelephone" SET NOT NULL,
ALTER COLUMN "numTelephone" SET DATA TYPE TEXT,
ALTER COLUMN "username" SET DATA TYPE TEXT,
ALTER COLUMN "password" SET DATA TYPE TEXT,
ADD CONSTRAINT "UTILISATEUR_pkey" PRIMARY KEY ("idUtilisateur");
DROP SEQUENCE "UTILISATEUR_idUtilisateur_seq";

-- DropEnum
DROP TYPE "TypeNotification";

-- CreateIndex
CREATE UNIQUE INDEX "PANIER_idCaddie_key" ON "PANIER"("idCaddie");

-- CreateIndex
CREATE UNIQUE INDEX "PRODUIT_PANIER_idProduit_idPanier_key" ON "PRODUIT_PANIER"("idProduit", "idPanier");

-- CreateIndex
CREATE UNIQUE INDEX "RECU_PANIER_idPanier_key" ON "RECU_PANIER"("idPanier");

-- AddForeignKey
ALTER TABLE "CLIENT" ADD CONSTRAINT "CLIENT_idUtilisateur_fkey" FOREIGN KEY ("idUtilisateur") REFERENCES "UTILISATEUR"("idUtilisateur") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GERANT" ADD CONSTRAINT "GERANT_idUtilisateur_fkey" FOREIGN KEY ("idUtilisateur") REFERENCES "UTILISATEUR"("idUtilisateur") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EMPLOYE" ADD CONSTRAINT "EMPLOYE_idUtilisateur_fkey" FOREIGN KEY ("idUtilisateur") REFERENCES "UTILISATEUR"("idUtilisateur") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EMPLOYE" ADD CONSTRAINT "EMPLOYE_idGerant_fkey" FOREIGN KEY ("idGerant") REFERENCES "GERANT"("idGerant") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PRODUIT" ADD CONSTRAINT "PRODUIT_idGerant_fkey" FOREIGN KEY ("idGerant") REFERENCES "GERANT"("idGerant") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PANIER" ADD CONSTRAINT "PANIER_idClient_fkey" FOREIGN KEY ("idClient") REFERENCES "CLIENT"("idClient") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PANIER" ADD CONSTRAINT "PANIER_idCaddie_fkey" FOREIGN KEY ("idCaddie") REFERENCES "CADDIE"("idCaddie") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PRODUIT_OFFRE" ADD CONSTRAINT "PRODUIT_OFFRE_idOffre_fkey" FOREIGN KEY ("idOffre") REFERENCES "OFFRE"("idOffre") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RECOMMANDATION" ADD CONSTRAINT "RECOMMANDATION_idClient_fkey" FOREIGN KEY ("idClient") REFERENCES "CLIENT"("idClient") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RECOMMANDATION_PRODUIT" ADD CONSTRAINT "RECOMMANDATION_PRODUIT_idRec_fkey" FOREIGN KEY ("idRec") REFERENCES "RECOMMANDATION"("idRec") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NOTIFICATION" ADD CONSTRAINT "NOTIFICATION_idClient_fkey" FOREIGN KEY ("idClient") REFERENCES "CLIENT"("idClient") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NOTIFICATION_OFFRE" ADD CONSTRAINT "NOTIFICATION_OFFRE_idNotif_fkey" FOREIGN KEY ("idNotif") REFERENCES "NOTIFICATION"("idNotif") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NOTIFICATION_OFFRE" ADD CONSTRAINT "NOTIFICATION_OFFRE_idOffre_fkey" FOREIGN KEY ("idOffre") REFERENCES "OFFRE"("idOffre") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CLIENT_LISTACHATS" ADD CONSTRAINT "CLIENT_LISTACHATS_idClient_fkey" FOREIGN KEY ("idClient") REFERENCES "CLIENT"("idClient") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CLIENT_LISTACHATS" ADD CONSTRAINT "CLIENT_LISTACHATS_idList_fkey" FOREIGN KEY ("idList") REFERENCES "LISTACHATS"("idList") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CLIENT_CADDIE" ADD CONSTRAINT "CLIENT_CADDIE_idClient_fkey" FOREIGN KEY ("idClient") REFERENCES "CLIENT"("idClient") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CLIENT_CADDIE" ADD CONSTRAINT "CLIENT_CADDIE_idCaddie_fkey" FOREIGN KEY ("idCaddie") REFERENCES "CADDIE"("idCaddie") ON DELETE CASCADE ON UPDATE CASCADE;
