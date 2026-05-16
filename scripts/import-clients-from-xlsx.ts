import 'dotenv/config';
import * as path from 'path';
import * as XLSX from 'xlsx';
import * as bcrypt from 'bcrypt';
import {
  Composants,
  Poste,
  PreferenceAlimentaire,
  Prisma,
  RoleUtilisateur,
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
      'Missing Excel file path. Example: npx ts-node import-clients-from-xlsx.ts "ClientsDataset.xlsx" --dry-run',
    );
  }

  return options as CliOptions;
}

function asTrimmedString(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).trim();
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
  fieldName: string,
): TEnum[keyof TEnum][] {
  const raw = asTrimmedString(value);
  if (!raw) return [];

  return raw
    .split(/[,\n;]+/)
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => {
      const match = getEnumMatch(item, enumObject);
      if (!match) {
        throw new Error(
          `${fieldName} "${item}" is invalid. Allowed: ${Object.values(enumObject).join(', ')}`,
        );
      }
      return match;
    });
}

// Maps the freeform role strings in the sheet to Prisma enums + Poste
function parseRole(raw: string): { role: RoleUtilisateur; poste?: Poste } {
  const normalized = raw.trim().toLowerCase();

  if (normalized === 'client') {
    return { role: RoleUtilisateur.CLIENT };
  }
  if (normalized.includes('caissier')) {
    return { role: RoleUtilisateur.EMPLOYE, poste: Poste.CAISSIER };
  }
  if (normalized.includes('responsable')) {
    return { role: RoleUtilisateur.EMPLOYE, poste: Poste.RESPONSABLE_RAYON };
  }
  if (normalized.includes('securit')) {
    return { role: RoleUtilisateur.EMPLOYE, poste: Poste.AGENT_DE_SECURITE };
  }

  // Fallback: treat anything unrecognised as CLIENT
  console.warn(`  [WARN] Unknown role "${raw}", defaulting to CLIENT`);
  return { role: RoleUtilisateur.CLIENT };
}

async function resolveGerantId(explicitGerantId?: string): Promise<string | null> {
  if (explicitGerantId) return explicitGerantId;
  if (process.env.CLIENT_IMPORT_GERANT_ID) return process.env.CLIENT_IMPORT_GERANT_ID;

  const gerant = await prisma.gerant.findFirst({
    select: { idGerant: true },
    orderBy: { idGerant: 'asc' },
  });

  return gerant?.idGerant ?? null;
}

type UserCreateData = Prisma.UtilisateurCreateInput;

const DEFAULT_PASSWORD = 'Password123!';

async function buildUserData(
  row: SheetRow,
  gerantId: string | null,
): Promise<UserCreateData> {
  const rawRole = asTrimmedString(row['role']);
  const { role, poste } = parseRole(rawRole);

  const password = await bcrypt.hash(DEFAULT_PASSWORD, 10);

  const base: UserCreateData = {
    idUtilisateur: asTrimmedString(row['idClient']) || undefined,
    prenom: asTrimmedString(row['prenom']),
    nom: asTrimmedString(row['nom']),
    email: asTrimmedString(row['email']),
    username: asTrimmedString(row['username']),
    numTelephone: asTrimmedString(row['numTelephone']),
    password,
    role,
    emailVerified: true,
  };

  if (role === RoleUtilisateur.CLIENT) {
    base.client = {
      create: {
        allergies: parseEnumList(row['allergies'], Composants, 'allergies'),
        preferencesAlimentaires: parseEnumList(
          row['PreferenceAlimentaire'],
          PreferenceAlimentaire,
          'PreferenceAlimentaire',
        ),
        vectorEmbeddingsC: [],
        solde: 0,
        points: 0,
      },
    };
  }

  if (role === RoleUtilisateur.EMPLOYE) {
    if (!gerantId) {
      throw new Error(
        'EMPLOYE row found but no GERANT available. Pass --gerant-id=<id> or set CLIENT_IMPORT_GERANT_ID.',
      );
    }
    base.employe = {
      create: {
        idGerant: gerantId,
        poste: poste ?? Poste.CAISSIER,
      },
    };
  }

  return base;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const absolutePath = path.resolve(options.filePath);
  const workbook = XLSX.readFile(absolutePath);
  const sheetName = options.sheetName ?? workbook.SheetNames[0];

  if (!sheetName || !workbook.Sheets[sheetName]) {
    throw new Error(
      `Sheet "${options.sheetName ?? ''}" not found. Available: ${workbook.SheetNames.join(', ')}`,
    );
  }

  const rawRows = XLSX.utils.sheet_to_json<SheetRow>(workbook.Sheets[sheetName], {
    defval: '',
  });
  const rows = options.limit !== undefined ? rawRows.slice(0, options.limit) : rawRows;

  if (rows.length === 0) throw new Error('The selected sheet is empty');

  const gerantId = options.dryRun
    ? (options.gerantId ?? process.env.CLIENT_IMPORT_GERANT_ID ?? 'DRY_RUN_GERANT')
    : await resolveGerantId(options.gerantId);

  console.log(`File:    ${absolutePath}`);
  console.log(`Sheet:   ${sheetName}`);
  console.log(`Rows:    ${rows.length}`);
  console.log(`Mode:    ${options.dryRun ? 'dry-run' : 'import'}`);
  console.log(`Gerant:  ${gerantId ?? '(none — no EMPLOYE rows expected)'}`);
  console.log('');

  let created = 0;
  let updated = 0;
  let failed = 0;

  for (let index = 0; index < rows.length; index += 1) {
    const rowNumber = index + 2; // +2: 1-indexed + header row
    const row = rows[index];

    try {
      const userData = await buildUserData(row, gerantId);

      if (options.dryRun) {
        console.log(
          `[DRY-RUN] Row ${rowNumber}: ${userData.prenom} ${userData.nom} <${userData.email}> (${userData.role})`,
        );
        continue;
      }

      const existing = await prisma.utilisateur.findFirst({
        where: {
          OR: [
            { email: userData.email as string },
            { username: userData.username as string },
          ],
        },
        select: { idUtilisateur: true },
      });

      if (existing) {
        // Update base user fields only (no nested re-create)
        await prisma.utilisateur.update({
          where: { idUtilisateur: existing.idUtilisateur },
          data: {
            prenom: userData.prenom,
            nom: userData.nom,
            email: userData.email,
            username: userData.username,
            numTelephone: userData.numTelephone,
            password: userData.password,
          },
        });
        updated += 1;
        console.log(`[UPDATED] Row ${rowNumber}: ${userData.email}`);
      } else {
        await prisma.utilisateur.create({ data: userData });
        created += 1;
        console.log(`[CREATED] Row ${rowNumber}: ${userData.email}`);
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