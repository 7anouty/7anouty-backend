/*
  Warnings:

  - You are about to drop the column `listeClients` on the `CADDIE` table. All the data in the column will be lost.
  - You are about to drop the column `listAchats` on the `CLIENT` table. All the data in the column will be lost.
  - You are about to drop the column `preferences` on the `CLIENT` table. All the data in the column will be lost.
  - You are about to drop the column `produits` on the `LISTACHATS` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "CADDIE" DROP COLUMN "listeClients";

-- AlterTable
ALTER TABLE "CLIENT" DROP COLUMN "listAchats",
DROP COLUMN "preferences";

-- AlterTable
ALTER TABLE "LISTACHATS" DROP COLUMN "produits";

-- CreateTable
CREATE TABLE "_ClientPreferences" (
    "A" TEXT NOT NULL,
    "B" INTEGER NOT NULL,

    CONSTRAINT "_ClientPreferences_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateTable
CREATE TABLE "_ListAchatsProduits" (
    "A" TEXT NOT NULL,
    "B" INTEGER NOT NULL,

    CONSTRAINT "_ListAchatsProduits_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_ClientPreferences_B_index" ON "_ClientPreferences"("B");

-- CreateIndex
CREATE INDEX "_ListAchatsProduits_B_index" ON "_ListAchatsProduits"("B");

-- AddForeignKey
ALTER TABLE "_ClientPreferences" ADD CONSTRAINT "_ClientPreferences_A_fkey" FOREIGN KEY ("A") REFERENCES "CLIENT"("idClient") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ClientPreferences" ADD CONSTRAINT "_ClientPreferences_B_fkey" FOREIGN KEY ("B") REFERENCES "PRODUIT"("idProduit") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ListAchatsProduits" ADD CONSTRAINT "_ListAchatsProduits_A_fkey" FOREIGN KEY ("A") REFERENCES "LISTACHATS"("idList") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ListAchatsProduits" ADD CONSTRAINT "_ListAchatsProduits_B_fkey" FOREIGN KEY ("B") REFERENCES "PRODUIT"("idProduit") ON DELETE CASCADE ON UPDATE CASCADE;
