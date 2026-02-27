/*
  Warnings:

  - You are about to drop the `products` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `users` table. If the table is not empty, all the data it contains will be lost.

*/
-- CreateEnum
CREATE TYPE "RoleUtilisateur" AS ENUM ('Client', 'Gerant', 'Employe');

-- CreateEnum
CREATE TYPE "StatutPanier" AS ENUM ('actif', 'paye', 'abandonne');

-- CreateEnum
CREATE TYPE "TypeOffre" AS ENUM ('Promotion', 'Reduction');

-- CreateEnum
CREATE TYPE "TypeNotification" AS ENUM ('Succes', 'Fail', 'Recommandation');

-- DropTable
DROP TABLE "products";

-- DropTable
DROP TABLE "users";

-- CreateTable
CREATE TABLE "UTILISATEUR" (
    "idUtilisateur" SERIAL NOT NULL,
    "nom" VARCHAR(100) NOT NULL,
    "prenom" VARCHAR(100) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "numTelephone" VARCHAR(20),
    "username" VARCHAR(50) NOT NULL,
    "password" VARCHAR(255) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "role" "RoleUtilisateur" NOT NULL,

    CONSTRAINT "UTILISATEUR_pkey" PRIMARY KEY ("idUtilisateur")
);

-- CreateTable
CREATE TABLE "CLIENT" (
    "idClient" SERIAL NOT NULL,
    "idUtilisateur" INTEGER NOT NULL,
    "preferences" JSONB,
    "listeAchats" JSONB,
    "allergies" JSONB,
    "vectorEmbeddings" JSONB,

    CONSTRAINT "CLIENT_pkey" PRIMARY KEY ("idClient")
);

-- CreateTable
CREATE TABLE "GERANT" (
    "idGerant" SERIAL NOT NULL,
    "idUtilisateur" INTEGER NOT NULL,
    "role" VARCHAR(100) NOT NULL,

    CONSTRAINT "GERANT_pkey" PRIMARY KEY ("idGerant")
);

-- CreateTable
CREATE TABLE "EMPLOYE" (
    "idEmploye" SERIAL NOT NULL,
    "idUtilisateur" INTEGER NOT NULL,
    "poste" VARCHAR(100) NOT NULL,

    CONSTRAINT "EMPLOYE_pkey" PRIMARY KEY ("idEmploye")
);

-- CreateTable
CREATE TABLE "PRODUIT" (
    "idProduit" SERIAL NOT NULL,
    "nomProduit" VARCHAR(255) NOT NULL,
    "barcodeP" VARCHAR(50) NOT NULL,
    "prixP" DECIMAL(10,2) NOT NULL,
    "imageP" VARCHAR(500),
    "instock" BOOLEAN NOT NULL DEFAULT true,
    "quantite" INTEGER NOT NULL DEFAULT 0,
    "poids" DECIMAL(10,3) NOT NULL,
    "rayon" VARCHAR(100) NOT NULL,
    "type" VARCHAR(100) NOT NULL,
    "ingredients" JSONB,
    "vectorEmbeddingsP" JSONB,

    CONSTRAINT "PRODUIT_pkey" PRIMARY KEY ("idProduit")
);

-- CreateTable
CREATE TABLE "CADDIE" (
    "idCaddie" SERIAL NOT NULL,
    "listeClients" JSONB,
    "dateCreation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CADDIE_pkey" PRIMARY KEY ("idCaddie")
);

-- CreateTable
CREATE TABLE "PANIER" (
    "idPanier" SERIAL NOT NULL,
    "idClient" INTEGER NOT NULL,
    "poidsTotal" DOUBLE PRECISION NOT NULL,
    "dateCreation" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "statut" "StatutPanier" NOT NULL,

    CONSTRAINT "PANIER_pkey" PRIMARY KEY ("idPanier")
);

-- CreateTable
CREATE TABLE "RECU" (
    "idRecu" SERIAL NOT NULL,
    "numRecu" VARCHAR(50) NOT NULL,
    "idTransaction" VARCHAR(100) NOT NULL,
    "dateR" DATE NOT NULL,
    "heureR" TIME(0) NOT NULL,
    "methodePaiement" VARCHAR(100) NOT NULL,
    "prixTotal" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "RECU_pkey" PRIMARY KEY ("idRecu")
);

-- CreateTable
CREATE TABLE "OFFRE" (
    "idOffre" SERIAL NOT NULL,
    "dateDebut" DATE NOT NULL,
    "dateFin" DATE NOT NULL,
    "tauxReduction" DECIMAL(5,2) NOT NULL,
    "prixPromo" DECIMAL(10,2) NOT NULL,
    "typeOffre" "TypeOffre" NOT NULL,

    CONSTRAINT "OFFRE_pkey" PRIMARY KEY ("idOffre")
);

-- CreateTable
CREATE TABLE "RECOMMANDATION" (
    "idRec" SERIAL NOT NULL,
    "idClient" INTEGER NOT NULL,
    "scoreAffinite" DOUBLE PRECISION NOT NULL,
    "dateGeneration" DATE NOT NULL,
    "estConsulte" BOOLEAN NOT NULL DEFAULT false,
    "summary" TEXT,

    CONSTRAINT "RECOMMANDATION_pkey" PRIMARY KEY ("idRec")
);

-- CreateTable
CREATE TABLE "NOTIFICATION" (
    "idNotif" SERIAL NOT NULL,
    "idClient" INTEGER NOT NULL,
    "titre" VARCHAR(255) NOT NULL,
    "contenu" TEXT NOT NULL,
    "type" "TypeNotification" NOT NULL,
    "dateNotif" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "estLue" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "NOTIFICATION_pkey" PRIMARY KEY ("idNotif")
);

-- CreateTable
CREATE TABLE "LISTACHATS" (
    "idList" SERIAL NOT NULL,
    "produits" JSONB,

    CONSTRAINT "LISTACHATS_pkey" PRIMARY KEY ("idList")
);

-- CreateTable
CREATE TABLE "CLIENT_CADDIE" (
    "idClient" INTEGER NOT NULL,
    "idCaddie" INTEGER NOT NULL,

    CONSTRAINT "CLIENT_CADDIE_pkey" PRIMARY KEY ("idClient","idCaddie")
);

-- CreateTable
CREATE TABLE "PRODUIT_PANIER" (
    "idProduitPanier" SERIAL NOT NULL,
    "idProduit" INTEGER NOT NULL,
    "idPanier" INTEGER NOT NULL,
    "qte" INTEGER NOT NULL,
    "prixUnitaire" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "PRODUIT_PANIER_pkey" PRIMARY KEY ("idProduitPanier")
);

-- CreateTable
CREATE TABLE "PRODUIT_OFFRE" (
    "idProduit" INTEGER NOT NULL,
    "idOffre" INTEGER NOT NULL,

    CONSTRAINT "PRODUIT_OFFRE_pkey" PRIMARY KEY ("idProduit","idOffre")
);

-- CreateTable
CREATE TABLE "RECOMMANDATION_PRODUIT" (
    "idRec" INTEGER NOT NULL,
    "idProduit" INTEGER NOT NULL,

    CONSTRAINT "RECOMMANDATION_PRODUIT_pkey" PRIMARY KEY ("idRec","idProduit")
);

-- CreateTable
CREATE TABLE "NOTIFICATION_OFFRE" (
    "idNotif" INTEGER NOT NULL,
    "idOffre" INTEGER NOT NULL,

    CONSTRAINT "NOTIFICATION_OFFRE_pkey" PRIMARY KEY ("idNotif","idOffre")
);

-- CreateTable
CREATE TABLE "RECU_PANIER" (
    "idRecu" INTEGER NOT NULL,
    "idPanier" INTEGER NOT NULL,

    CONSTRAINT "RECU_PANIER_pkey" PRIMARY KEY ("idRecu","idPanier")
);

-- CreateTable
CREATE TABLE "CLIENT_LISTACHATS" (
    "idClient" INTEGER NOT NULL,
    "idList" INTEGER NOT NULL,

    CONSTRAINT "CLIENT_LISTACHATS_pkey" PRIMARY KEY ("idClient","idList")
);

-- CreateIndex
CREATE UNIQUE INDEX "UTILISATEUR_email_key" ON "UTILISATEUR"("email");

-- CreateIndex
CREATE UNIQUE INDEX "UTILISATEUR_username_key" ON "UTILISATEUR"("username");

-- CreateIndex
CREATE UNIQUE INDEX "CLIENT_idUtilisateur_key" ON "CLIENT"("idUtilisateur");

-- CreateIndex
CREATE UNIQUE INDEX "GERANT_idUtilisateur_key" ON "GERANT"("idUtilisateur");

-- CreateIndex
CREATE UNIQUE INDEX "EMPLOYE_idUtilisateur_key" ON "EMPLOYE"("idUtilisateur");

-- CreateIndex
CREATE UNIQUE INDEX "PRODUIT_barcodeP_key" ON "PRODUIT"("barcodeP");

-- CreateIndex
CREATE UNIQUE INDEX "RECU_numRecu_key" ON "RECU"("numRecu");

-- CreateIndex
CREATE UNIQUE INDEX "NOTIFICATION_OFFRE_idNotif_key" ON "NOTIFICATION_OFFRE"("idNotif");

-- CreateIndex
CREATE UNIQUE INDEX "CLIENT_LISTACHATS_idList_key" ON "CLIENT_LISTACHATS"("idList");

-- AddForeignKey
ALTER TABLE "CLIENT" ADD CONSTRAINT "CLIENT_idUtilisateur_fkey" FOREIGN KEY ("idUtilisateur") REFERENCES "UTILISATEUR"("idUtilisateur") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GERANT" ADD CONSTRAINT "GERANT_idUtilisateur_fkey" FOREIGN KEY ("idUtilisateur") REFERENCES "UTILISATEUR"("idUtilisateur") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EMPLOYE" ADD CONSTRAINT "EMPLOYE_idUtilisateur_fkey" FOREIGN KEY ("idUtilisateur") REFERENCES "UTILISATEUR"("idUtilisateur") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PANIER" ADD CONSTRAINT "PANIER_idClient_fkey" FOREIGN KEY ("idClient") REFERENCES "CLIENT"("idClient") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RECOMMANDATION" ADD CONSTRAINT "RECOMMANDATION_idClient_fkey" FOREIGN KEY ("idClient") REFERENCES "CLIENT"("idClient") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NOTIFICATION" ADD CONSTRAINT "NOTIFICATION_idClient_fkey" FOREIGN KEY ("idClient") REFERENCES "CLIENT"("idClient") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CLIENT_CADDIE" ADD CONSTRAINT "CLIENT_CADDIE_idClient_fkey" FOREIGN KEY ("idClient") REFERENCES "CLIENT"("idClient") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CLIENT_CADDIE" ADD CONSTRAINT "CLIENT_CADDIE_idCaddie_fkey" FOREIGN KEY ("idCaddie") REFERENCES "CADDIE"("idCaddie") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PRODUIT_PANIER" ADD CONSTRAINT "PRODUIT_PANIER_idProduit_fkey" FOREIGN KEY ("idProduit") REFERENCES "PRODUIT"("idProduit") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PRODUIT_PANIER" ADD CONSTRAINT "PRODUIT_PANIER_idPanier_fkey" FOREIGN KEY ("idPanier") REFERENCES "PANIER"("idPanier") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PRODUIT_OFFRE" ADD CONSTRAINT "PRODUIT_OFFRE_idProduit_fkey" FOREIGN KEY ("idProduit") REFERENCES "PRODUIT"("idProduit") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PRODUIT_OFFRE" ADD CONSTRAINT "PRODUIT_OFFRE_idOffre_fkey" FOREIGN KEY ("idOffre") REFERENCES "OFFRE"("idOffre") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RECOMMANDATION_PRODUIT" ADD CONSTRAINT "RECOMMANDATION_PRODUIT_idRec_fkey" FOREIGN KEY ("idRec") REFERENCES "RECOMMANDATION"("idRec") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RECOMMANDATION_PRODUIT" ADD CONSTRAINT "RECOMMANDATION_PRODUIT_idProduit_fkey" FOREIGN KEY ("idProduit") REFERENCES "PRODUIT"("idProduit") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NOTIFICATION_OFFRE" ADD CONSTRAINT "NOTIFICATION_OFFRE_idNotif_fkey" FOREIGN KEY ("idNotif") REFERENCES "NOTIFICATION"("idNotif") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NOTIFICATION_OFFRE" ADD CONSTRAINT "NOTIFICATION_OFFRE_idOffre_fkey" FOREIGN KEY ("idOffre") REFERENCES "OFFRE"("idOffre") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RECU_PANIER" ADD CONSTRAINT "RECU_PANIER_idRecu_fkey" FOREIGN KEY ("idRecu") REFERENCES "RECU"("idRecu") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RECU_PANIER" ADD CONSTRAINT "RECU_PANIER_idPanier_fkey" FOREIGN KEY ("idPanier") REFERENCES "PANIER"("idPanier") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CLIENT_LISTACHATS" ADD CONSTRAINT "CLIENT_LISTACHATS_idClient_fkey" FOREIGN KEY ("idClient") REFERENCES "CLIENT"("idClient") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CLIENT_LISTACHATS" ADD CONSTRAINT "CLIENT_LISTACHATS_idList_fkey" FOREIGN KEY ("idList") REFERENCES "LISTACHATS"("idList") ON DELETE CASCADE ON UPDATE CASCADE;
