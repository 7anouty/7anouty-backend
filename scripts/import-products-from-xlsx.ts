import 'dotenv/config';
import * as path from 'path';
import * as XLSX from 'xlsx';
import {
  CategorieProduit,
  Composants,
  Emplacement,
  EvenementProduit,
  PreferenceAlimentaire,
  Prisma,
  Statut,
} from '@prisma/client';
import { prisma } from '../src/prisma.client';

type SheetRow = Record<string, unknown>;

type CliOptions = {
  filePath: string;
  sheetName?: string;
  gerantId?: string;
  dryRun: boolean;
  limit?: number;
  defaultPoids: number;
};

function parseArgs(argv: string[]): CliOptions {
  const options: Partial<CliOptions> = {
    dryRun: false,
    defaultPoids: 0.5,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];

    if (!arg.startsWith('--') && !options.filePath) {
      options.filePath = arg;
      continue;
    }

    if (arg === '--dry-run') {
      options.dryRun = true;
      continue;
    }

    if (arg.startsWith('--sheet=')) {
      options.sheetName = arg.slice('--sheet='.length);
      continue;
    }

    if (arg === '--sheet') {
      options.sheetName = argv[i + 1];
      i += 1;
      continue;
    }

    if (arg.startsWith('--gerant-id=')) {
      options.gerantId = arg.slice('--gerant-id='.length);
      continue;
    }

    if (arg === '--gerant-id') {
      options.gerantId = argv[i + 1];
      i += 1;
      continue;
    }

    if (arg.startsWith('--limit=')) {
      options.limit = Number(arg.slice('--limit='.length));
      continue;
    }

    if (arg === '--limit') {
      options.limit = Number(argv[i + 1]);
      i += 1;
      continue;
    }

    if (arg.startsWith('--default-poids=')) {
      options.defaultPoids = Number(arg.slice('--default-poids='.length));
      continue;
    }

    if (arg === '--default-poids') {
      options.defaultPoids = Number(argv[i + 1]);
      i += 1;
      continue;
    }
  }

  if (!options.filePath) {
    throw new Error(
      'Missing Excel file path. Example: npm run import:products -- "C:\\path\\Products.xlsx" --dry-run',
    );
  }

  if (!Number.isFinite(options.defaultPoids) || options.defaultPoids <= 0) {
    throw new Error('--default-poids must be a positive number');
  }

  if (
    options.limit !== undefined &&
    (!Number.isInteger(options.limit) || options.limit <= 0)
  ) {
    throw new Error('--limit must be a positive integer');
  }

  return options as CliOptions;
}

function getCell(row: SheetRow, ...keys: string[]): unknown {
  for (const key of keys) {
    if (key in row) return row[key];
  }

  return undefined;
}

function asTrimmedString(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

function asNullableString(value: unknown): string | null {
  const normalized = asTrimmedString(value);
  return normalized === '' ? null : normalized;
}

function asRequiredString(value: unknown, fieldName: string): string {
  const normalized = asTrimmedString(value);
  if (!normalized) {
    throw new Error(`${fieldName} is required`);
  }
  return normalized;
}

function asNumber(value: unknown, fieldName: string, fallback = 0): number {
  const normalized = asTrimmedString(value);
  if (!normalized) return fallback;

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    throw new Error(`${fieldName} must be a valid number`);
  }

  return parsed;
}

function asInteger(value: unknown, fieldName: string, fallback = 0): number {
  const parsed = asNumber(value, fieldName, fallback);
  if (!Number.isInteger(parsed)) {
    throw new Error(`${fieldName} must be an integer`);
  }
  return parsed;
}

function splitList(value: unknown): string[] {
  const normalized = asTrimmedString(value);
  if (!normalized) return [];

  return normalized
    .split(/[,\n;]+/)
    .map((part) => part.trim())
    .filter(Boolean);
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
  aliases?: Record<string, string>,
): TEnum[keyof TEnum] | undefined {
  const normalized = normalizeEnumToken(raw);
  const aliasTarget = aliases?.[normalized];

  const target = aliasTarget ?? normalized;
  return Object.values(enumObject).find(
    (entry) => normalizeEnumToken(entry) === target,
  );
}

function parseEnumValue<TEnum extends Record<string, string>>(
  value: unknown,
  enumObject: TEnum,
  fieldName: string,
  fallback?: TEnum[keyof TEnum],
  aliases?: Record<string, string>,
): TEnum[keyof TEnum] {
  const raw = asTrimmedString(value);
  if (!raw) {
    if (fallback !== undefined) return fallback;
    throw new Error(`${fieldName} is required`);
  }

  const match = getEnumMatch(raw, enumObject, aliases);

  if (!match) {
    throw new Error(
      `${fieldName} "${raw}" is invalid. Allowed values: ${Object.values(enumObject).join(', ')}`,
    );
  }

  return match;
}

function parseCompoundEnumChunk<TEnum extends Record<string, string>>(
  value: string,
  enumObject: TEnum,
  fieldName: string,
): TEnum[keyof TEnum][] {
  const normalizedInput = normalizeEnumToken(value);
  const normalizedEntries = Object.values(enumObject)
    .map((entry) => ({
      entry,
      normalized: normalizeEnumToken(entry),
    }))
    .sort((left, right) => right.normalized.length - left.normalized.length);

  const matches: TEnum[keyof TEnum][] = [];
  let cursor = normalizedInput;

  while (cursor.length > 0) {
    const match = normalizedEntries.find(
      (entry) =>
        cursor === entry.normalized ||
        cursor.startsWith(`${entry.normalized}_`),
    );

    if (!match) {
      throw new Error(
        `${fieldName} "${value}" is invalid. Allowed values: ${Object.values(enumObject).join(', ')}`,
      );
    }

    matches.push(match.entry);
    cursor =
      cursor === match.normalized
        ? ''
        : cursor.slice(match.normalized.length + 1);
  }

  return matches;
}

function parseEnumList<TEnum extends Record<string, string>>(
  value: unknown,
  enumObject: TEnum,
  fieldName: string,
): TEnum[keyof TEnum][] {
  const rawItems = splitList(value);

  return rawItems.flatMap((item) => {
    const directMatch = getEnumMatch(item, enumObject);
    if (directMatch) return [directMatch];
    return parseCompoundEnumChunk(item, enumObject, fieldName);
  });
}

type ProductCreateData = Prisma.ProduitUncheckedCreateInput;
type ProductUpdateData = Prisma.ProduitUncheckedUpdateInput;

function buildProductData(
  row: SheetRow,
  gerantId: string,
  defaultPoids: number,
): { createData: ProductCreateData; updateData: ProductUpdateData } {
  const quantite = asInteger(getCell(row, 'quantite'), 'quantite', 0);
  const instockCell = getCell(row, 'instock');
  const instock = asTrimmedString(instockCell)
    ? parseEnumValue(instockCell, Statut, 'instock')
    : quantite > 0
      ? Statut.EN_STOCK
      : Statut.RUPTURE;

  const createData: ProductCreateData = {
    idProduit: asNullableString(getCell(row, 'idProduit')) ?? undefined,
    nomProduit: asRequiredString(getCell(row, 'nomProduit'), 'nomProduit'),
    barcodeP: asRequiredString(getCell(row, 'barcodeP'), 'barcodeP'),
    prixP: asNumber(getCell(row, 'prixP'), 'prixP'),
    imageP: asNullableString(getCell(row, 'imageP')),
    quantite,
    poids: asNumber(getCell(row, 'poids'), 'poids', defaultPoids),
    idGerant: gerantId,
    rayon: parseEnumValue(getCell(row, 'rayon'), Emplacement, 'rayon'),
    ingredients: parseEnumList(
      getCell(row, 'Ingredients', 'ingredients'),
      Composants,
      'ingredients',
    ),
    vectorEmbeddingsP: [],
    categorie: parseEnumValue(
      getCell(row, 'categorie'),
      CategorieProduit,
      'categorie',
    ),
    labelsAlimentaires: parseEnumList(
      getCell(row, 'labelsAlimentaires'),
      PreferenceAlimentaire,
      'labelsAlimentaires',
    ),
    noteGenerale: asNumber(getCell(row, 'noteGenerale'), 'noteGenerale', 0),
    nombreAvis: asInteger(getCell(row, 'nombreAvis'), 'nombreAvis', 0),
    evenement: parseEnumValue(
      getCell(row, 'evenement'),
      EvenementProduit,
      'evenement',
      EvenementProduit.NORMAL,
      { AID: 'EID' },
    ),
    glucides: asNumber(getCell(row, 'glucides'), 'glucides', 0),
    lipides: asNumber(getCell(row, 'lipides'), 'lipides', 0),
    proteins: asNumber(getCell(row, 'proteins'), 'proteins', 0),
    instock,
  };

  const updateData: ProductUpdateData = {
    nomProduit: createData.nomProduit,
    barcodeP: createData.barcodeP,
    prixP: createData.prixP,
    imageP: createData.imageP,
    quantite: createData.quantite,
    poids: createData.poids,
    idGerant: createData.idGerant,
    rayon: createData.rayon,
    ingredients: { set: createData.ingredients },
    vectorEmbeddingsP: { set: createData.vectorEmbeddingsP },
    categorie: createData.categorie,
    labelsAlimentaires: { set: createData.labelsAlimentaires },
    noteGenerale: createData.noteGenerale,
    nombreAvis: createData.nombreAvis,
    evenement: createData.evenement,
    glucides: createData.glucides,
    lipides: createData.lipides,
    proteins: createData.proteins,
    instock: createData.instock,
  };

  return { createData, updateData };
}

async function resolveGerantId(explicitGerantId?: string): Promise<string> {
  if (explicitGerantId) return explicitGerantId;
  if (process.env.PRODUCT_IMPORT_GERANT_ID) {
    return process.env.PRODUCT_IMPORT_GERANT_ID;
  }

  const gerant = await prisma.gerant.findFirst({
    select: { idGerant: true },
    orderBy: { idGerant: 'asc' },
  });

  if (!gerant) {
    throw new Error(
      'No GERANT found in the database. Create one first or pass --gerant-id=<idGerant>.',
    );
  }

  return gerant.idGerant;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const absolutePath = path.resolve(options.filePath);
  const workbook = XLSX.readFile(absolutePath);
  const sheetName = options.sheetName ?? workbook.SheetNames[0];

  if (!sheetName || !workbook.Sheets[sheetName]) {
    throw new Error(
      `Sheet "${options.sheetName ?? ''}" not found. Available sheets: ${workbook.SheetNames.join(', ')}`,
    );
  }

  const worksheet = workbook.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<SheetRow>(worksheet, {
    defval: '',
  });
  const rows =
    options.limit !== undefined ? rawRows.slice(0, options.limit) : rawRows;

  if (rows.length === 0) {
    throw new Error('The selected sheet is empty');
  }

  const gerantId = options.dryRun
    ? options.gerantId ?? process.env.PRODUCT_IMPORT_GERANT_ID ?? 'DRY_RUN_GERANT'
    : await resolveGerantId(options.gerantId);

  console.log(`File: ${absolutePath}`);
  console.log(`Sheet: ${sheetName}`);
  console.log(`Rows to process: ${rows.length}`);
  console.log(`Mode: ${options.dryRun ? 'dry-run' : 'import'}`);
  console.log(`Gerant: ${gerantId}`);
  console.log(`Default poids: ${options.defaultPoids}`);

  let created = 0;
  let updated = 0;
  let failed = 0;

  for (let index = 0; index < rows.length; index += 1) {
    const rowNumber = index + 2;
    const row = rows[index];

    try {
      const { createData, updateData } = buildProductData(
        row,
        gerantId,
        options.defaultPoids,
      );

      if (options.dryRun) {
        console.log(
          `[DRY-RUN] Row ${rowNumber}: ${createData.nomProduit} (${createData.barcodeP})`,
        );
        continue;
      }

      const existing = await prisma.produit.findUnique({
        where: { barcodeP: createData.barcodeP },
        select: { idProduit: true },
      });

      if (existing) {
        await prisma.produit.update({
          where: { barcodeP: createData.barcodeP },
          data: updateData,
        });
        updated += 1;
        console.log(
          `[UPDATED] Row ${rowNumber}: ${createData.nomProduit} (${createData.barcodeP})`,
        );
      } else {
        await prisma.produit.create({
          data: createData,
        });
        created += 1;
        console.log(
          `[CREATED] Row ${rowNumber}: ${createData.nomProduit} (${createData.barcodeP})`,
        );
      }
    } catch (error) {
      failed += 1;
      const message =
        error instanceof Error ? error.message : 'Unknown import error';
      console.error(`[FAILED] Row ${rowNumber}: ${message}`);
    }
  }

  console.log('');
  console.log('Import summary');
  console.log(`Created: ${created}`);
  console.log(`Updated: ${updated}`);
  console.log(`Failed: ${failed}`);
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
