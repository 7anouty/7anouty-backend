import 'dotenv/config';
import * as path from 'path';
import * as XLSX from 'xlsx';
import {
  Composants,
  CategorieProduit,
  Emplacement,
  EvenementProduit,
  PreferenceAlimentaire,
  Statut,
  Prisma,
} from '@prisma/client';
import { prisma } from '../src/prisma.client';

type SheetRow = Record<string, unknown>;

type CliOptions = {
  filePath: string;
  sheetName?: string;
  dryRun: boolean;
  limit?: number;
  gerantId?: string;
};

function parseArgs(argv: string[]): CliOptions {
  const options: Partial<CliOptions> = { dryRun: false };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];

    if (!arg.startsWith('--') && !options.filePath) {
      options.filePath = arg;
      continue;
    }
    if (arg === '--dry-run') { options.dryRun = true; continue; }
    if (arg.startsWith('--sheet=')) { options.sheetName = arg.slice('--sheet='.length); continue; }
    if (arg === '--sheet') { options.sheetName = argv[++i]; continue; }
    if (arg.startsWith('--limit=')) { options.limit = Number(arg.slice('--limit='.length)); continue; }
    if (arg === '--limit') { options.limit = Number(argv[++i]); continue; }
    if (arg.startsWith('--gerant-id=')) { options.gerantId = arg.slice('--gerant-id='.length); continue; }
    if (arg === '--gerant-id') { options.gerantId = argv[++i]; continue; }
  }

  if (!options.filePath) {
    throw new Error(
      'Missing Excel file path. Example: npx ts-node scripts/import-products-simple.ts "products.xlsx" --gerant-id=<id>',
    );
  }

  return options as CliOptions;
}

function asTrimmedString(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

function asNumber(value: unknown): number {
  const num = Number(value);
  return isNaN(num) ? 0 : num;
}

function normalizeEnumToken(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toUpperCase();
}

function getEnumMatch<TEnum extends Record<string, string>>(
  raw: string,
  enumObject: TEnum,
): TEnum[keyof TEnum] | undefined {
  const normalized = normalizeEnumToken(raw);
  return Object.values(enumObject).find(
    (entry) => normalizeEnumToken(entry) === normalized,
  ) as TEnum[keyof TEnum] | undefined;
}

function parseEnumList<TEnum extends Record<string, string>>(
  value: unknown,
  enumObject: TEnum,
): TEnum[keyof TEnum][] {
  const raw = asTrimmedString(value);
  if (!raw) return [];

  return raw
    .split(/[,\n;|]+/)
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => {
      const match = getEnumMatch(item, enumObject);
      return match;
    })
    .filter((item) => item !== undefined) as TEnum[keyof TEnum][];
}

async function resolveGerantId(explicitGerantId?: string): Promise<string> {
  if (explicitGerantId) return explicitGerantId;
  if (process.env.PRODUCT_IMPORT_GERANT_ID) return process.env.PRODUCT_IMPORT_GERANT_ID;

  const gerant = await prisma.gerant.findFirst({
    select: { idGerant: true },
    orderBy: { idGerant: 'asc' },
  });

  if (!gerant) {
    throw new Error('No GERANT found. Pass --gerant-id=<id>');
  }

  return gerant.idGerant;
}

type ProductCreateData = Prisma.ProduitCreateInput;

async function buildProductData(
  row: SheetRow,
  gerantId: string,
): Promise<ProductCreateData> {
  const nomProduit = asTrimmedString(row['nomProduit']);
  const barcodeP = asTrimmedString(row['barcodeP']);
  const prixP = asNumber(row['prixP']);

  if (!nomProduit || !barcodeP || prixP <= 0) {
    throw new Error('Missing required fields: nomProduit, barcodeP, or prixP');
  }

  const rayon = getEnumMatch(asTrimmedString(row['rayon']), Emplacement);
  const categorie = getEnumMatch(asTrimmedString(row['categorie']), CategorieProduit);

  if (!rayon || !categorie) {
    throw new Error('Invalid rayon or categorie');
  }

  const data: ProductCreateData = {
    idProduit: asTrimmedString(row['idProduit']) || undefined,
    nomProduit,
    barcodeP,
    prixP,
    imageP: asTrimmedString(row['imageP']) || undefined,
    quantite: asNumber(row['quantite']),
    poids: asNumber(row['poids']) || 0.5,
    noteGenerale:asNumber(0),
    gerant: {
      connect: { idGerant: gerantId },
    },
    rayon,
    categorie,
    proteins: asNumber(row['proteins']),
    glucides: asNumber(row['glucides']),
    lipides: asNumber(row['lipides']),
    evenement: getEnumMatch(asTrimmedString(row['evenement']), EvenementProduit) || EvenementProduit.NORMAL,
    instock: getEnumMatch(asTrimmedString(row['instock']), Statut) || Statut.RUPTURE,
    ingredients: parseEnumList(row['Ingredients'], Composants),
    labelsAlimentaires: parseEnumList(row['labelsAlimentaires'], PreferenceAlimentaire),
  };

  return data;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const absolutePath = path.resolve(options.filePath);
  const workbook = XLSX.readFile(absolutePath);
  const sheetName = options.sheetName ?? workbook.SheetNames[0];

  if (!sheetName || !workbook.Sheets[sheetName]) {
    throw new Error(`Sheet "${options.sheetName ?? ''}" not found`);
  }

  const rawRows = XLSX.utils.sheet_to_json<SheetRow>(workbook.Sheets[sheetName], {
    defval: '',
  });
  const rows = options.limit !== undefined ? rawRows.slice(0, options.limit) : rawRows;

  if (rows.length === 0) throw new Error('The selected sheet is empty');

  const gerantId = options.dryRun
    ? (options.gerantId ?? process.env.PRODUCT_IMPORT_GERANT_ID ?? 'DRY_RUN_GERANT')
    : await resolveGerantId(options.gerantId);

  console.log(`File:    ${absolutePath}`);
  console.log(`Sheet:   ${sheetName}`);
  console.log(`Rows:    ${rows.length}`);
  console.log(`Mode:    ${options.dryRun ? 'dry-run' : 'import'}`);
  console.log(`Gerant:  ${gerantId}`);
  console.log('');

  let created = 0;
  let updated = 0;
  let failed = 0;

  for (let index = 0; index < rows.length; index += 1) {
    const rowNumber = index + 2;
    const row = rows[index];

    try {
      const productData = await buildProductData(row, gerantId);

      if (options.dryRun) {
        console.log(
          `[DRY-RUN] Row ${rowNumber}: ${productData.nomProduit} (${productData.barcodeP}) - ${productData.prixP}DA`,
        );
        continue;
      }

      const existing = await prisma.produit.findFirst({
        where: { barcodeP: productData.barcodeP },
        select: { idProduit: true },
      });

      if (existing) {
        await prisma.produit.update({
          where: { idProduit: existing.idProduit },
          data: {
            nomProduit: productData.nomProduit,
            prixP: productData.prixP,
            imageP: productData.imageP,
            quantite: productData.quantite,
            poids: productData.poids,
            rayon: productData.rayon,
            categorie: productData.categorie,
            proteins: productData.proteins,
            glucides: productData.glucides,
            lipides: productData.lipides,
            evenement: productData.evenement,
            instock: productData.instock,
            ingredients: productData.ingredients,
            labelsAlimentaires: productData.labelsAlimentaires,
          },
        });
        updated += 1;
        console.log(`[UPDATED] Row ${rowNumber}: ${productData.nomProduit}`);
      } else {
        await prisma.produit.create({ data: productData });
        created += 1;
        console.log(`[CREATED] Row ${rowNumber}: ${productData.nomProduit}`);
      }
    } catch (error) {
      failed += 1;
      const message = error instanceof Error ? error.message : 'Unknown error';
      console.error(`[FAILED]  Row ${rowNumber}: ${message}`);
    }
  }

  console.log('');
  console.log('─── Import summary ───────────────────────');
  console.log(`Created:   ${created}`);
  console.log(`Updated:   ${updated}`);
  console.log(`Failed:    ${failed}`);
  console.log(`Processed: ${rows.length}`);

  if (failed > 0 && !options.dryRun) {
    process.exitCode = 1;
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });