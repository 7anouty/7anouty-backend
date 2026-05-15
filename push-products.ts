import { PrismaClient, Statut, Emplacement, CategorieProduit, EvenementProduit, PreferenceAlimentaire, Composants } from '@prisma/client';
import * as fs from 'fs';
import { parse } from 'csv-parse';
import * as path from 'path';
import * as dotenv from 'dotenv';
dotenv.config();

const prisma = new PrismaClient();

// CONFIGURATION: Update this with a valid Gerant ID from your database
const DEFAULT_GERANT_ID = 'cm7p9z1l600003b6m7u8n2x4q'; // Get this from your GERANT table

async function main() {
  const filePath = path.resolve(__dirname, 'ProductsDataset_with_macros_v2_refilled_with_macros__1_ (1) (1).xlsx - Sheet1.csv');
  const records = [];

  const parser = fs.createReadStream(filePath).pipe(
    parse({
      columns: true,
      skip_empty_lines: true,
    })
  );

  console.log('Reading CSV file...');

  for await (const record of parser) {
    // Process comma-separated strings into Arrays
    const labels = record.labelsAlimentaires 
      ? record.labelsAlimentaires.split(',').map((s: string) => s.trim() as PreferenceAlimentaire) 
      : [];
    
    const ingredientsList = record.Ingredients 
      ? record.Ingredients.split(',').map((s: string) => s.trim() as Composants) 
      : [];

    // Map record to Prisma Model
    const productData = {
      idProduit: record.idProduit,
      nomProduit: record.nomProduit,
      barcodeP: record.barcodeP.toString(),
      prixP: parseFloat(record.prixP),
      imageP: record.imageP,
      quantite: parseInt(record.quantite, 10),
      poids: 0.5, // Default weight as it's missing in CSV
      idGerant: DEFAULT_GERANT_ID,
      rayon: record.rayon as Emplacement,
      categorie: record.categorie as CategorieProduit,
      evenement: (record.evenement || 'NORMAL') as EvenementProduit,
      instock: (record.instock || 'EN_STOCK') as Statut,
      proteins: parseFloat(record.proteins || '0'),
      glucides: parseFloat(record.glucides || '0'),
      lipides: parseFloat(record.lipides || '0'),
      labelsAlimentaires: labels,
      ingredients: ingredientsList,
      vectorEmbeddingsP: [], // Default empty
      noteGenerale: 0,
      nombreAvis: 0,
    };

    try {
      await prisma.produit.upsert({
        where: { barcodeP: productData.barcodeP },
        update: productData,
        create: productData,
      });
      console.log(`Upserted: ${productData.nomProduit}`);
    } catch (error) {
      console.error(`Error processing ${record.nomProduit}:`, error);
    }
  }

  console.log('Migration completed successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });