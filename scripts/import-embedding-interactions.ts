#!/usr/bin/env ts-node
/**
 * Import interactions from Excel + convert PKL embeddings
 * 
 * Usage:
 *   npx ts-node scripts/import-embeddings-interactions.ts interactions.xlsx --dry-run
 *   npx ts-node scripts/import-embeddings-interactions.ts interactions.xlsx
 *   npx ts-node scripts/import-embeddings-interactions.ts interactions.xlsx --pkl-dir=./recommender-data
 */
import 'dotenv/config';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaClient, InteractionType } from '@prisma/client';
import * as XLSX from 'xlsx';
import * as spawn from 'child_process';

const prisma = new PrismaClient();

interface Args {
  filePath: string;
  dryRun: boolean;
  pklDir: string;
}

interface InteractionRow {
  clientId?: string;
  idClient?: string;
  productId?: string;
  idProduit?: string;
  type?: string;
  score?: number;
  createdAt?: string;
}

interface ValidationError {
  row: number;
  error: string;
  data: InteractionRow;
}

// ============================================================================
// HELPER: Convert PKL to JSON using Python
// ============================================================================
async function pklToJson(pklFilePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const pythonScript = `
import pickle
import json
import sys

try:
    with open('${pklFilePath}', 'rb') as f:
        data = pickle.load(f)
    
    # Convert numpy arrays to lists if needed
    result = {}
    for key, value in data.items():
        if hasattr(value, 'tolist'):
            result[key] = value.tolist()
        else:
            result[key] = list(value) if isinstance(value, (list, tuple)) else value
    
    print(json.dumps(result))
except Exception as e:
    print(json.dumps({'error': str(e)}), file=sys.stderr)
    sys.exit(1)
`;

    const proc = spawn.spawn('python', ['-c', pythonScript]);
    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', data => {
      stdout += data.toString();
    });

    proc.stderr.on('data', data => {
      stderr += data.toString();
    });

    proc.on('close', code => {
      if (code !== 0) {
        reject(new Error(`Python error: ${stderr}`));
        return;
      }

      try {
        const result = JSON.parse(stdout);
        if (result.error) {
          reject(new Error(result.error));
        } else {
          resolve(JSON.stringify(result, null, 2));
        }
      } catch (e) {
        reject(new Error(`Failed to parse Python output: ${e}`));
      }
    });
  });
}

// ============================================================================
// HELPER: Validate Interaction Row
// ============================================================================
function validateInteractionRow(row: InteractionRow): { valid: boolean; error?: string } {
  const clientId = row.clientId || row.idClient;
  const productId = row.productId || row.idProduit;
  const type = row.type?.toUpperCase();

  if (!clientId || typeof clientId !== 'string') {
    return { valid: false, error: 'Missing or invalid clientId/idClient' };
  }

  if (!productId || typeof productId !== 'string') {
    return { valid: false, error: 'Missing or invalid productId/idProduit' };
  }

  const validTypes = ['CART_ADD', 'CART_REMOVE', 'PURCHASE', 'RATING'];
  if (!type || !validTypes.includes(type)) {
    return { 
      valid: false, 
      error: `Invalid type "${type}". Must be: ${validTypes.join(', ')}` 
    };
  }

  if (type === 'RATING') {
    const score = row.score ?? 0;
    if (score < 1 || score > 5) {
      return { valid: false, error: `RATING score must be 1-5, got ${score}` };
    }
  }

  return { valid: true };
}

// ============================================================================
// PROCESS: Import Embeddings (PKL → JSON)
// ============================================================================
async function processEmbeddings(pklDir: string, dryRun: boolean) {
  const files = [
    'preference_embeddingss.pkl',
    'product_content_vecss.pkl',
    'user_content_vecss.pkl',
    'event_embeddingss.pkl',
    'season_embeddingss.pkl',
    'preference_embeddingss.pkl'

  ];

  console.log('\n📦 Processing Embeddings...\n');

  const processed: string[] = [];
  const failed: { file: string; error: string }[] = [];

  for (const file of files) {
    const pklPath = path.join(pklDir, file);
    const jsonPath = path.join(pklDir, file.replace('.pkl', '.json'));

    if (!fs.existsSync(pklPath)) {
      console.log(`⏭️  Skipped (not found): ${file}`);
      continue;
    }

    if (fs.existsSync(jsonPath) && !dryRun) {
      console.log(`✓ Already exists: ${file.replace('.pkl', '.json')}`);
      processed.push(file);
      continue;
    }

    try {
      if (dryRun) {
        console.log(`[DRY RUN] Would convert: ${file} → ${file.replace('.pkl', '.json')}`);
        processed.push(file);
      } else {
        const jsonContent = await pklToJson(pklPath);
        fs.writeFileSync(jsonPath, jsonContent, 'utf-8');
        console.log(`✅ Converted: ${file} → ${file.replace('.pkl', '.json')}`);
        processed.push(file);
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      console.error(`❌ Failed: ${file} - ${msg}`);
      failed.push({ file, error: msg });
    }
  }

  return { processed, failed };
}

// ============================================================================
// PROCESS: Import Interactions (Excel → DB)
// ============================================================================
async function processInteractions(filePath: string, dryRun: boolean) {
  console.log('\n📊 Processing Interactions...\n');

  if (!fs.existsSync(filePath)) {
    throw new Error(`File not found: ${filePath}`);
  }

  const workbook = XLSX.readFile(filePath);
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows: InteractionRow[] = XLSX.utils.sheet_to_json(sheet);

  let imported = 0;
  let skipped = 0;
  const errors: ValidationError[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowNum = i + 2;

    const validation = validateInteractionRow(row);
    if (!validation.valid) {
      errors.push({ row: rowNum, error: validation.error!, data: row });
      skipped++;
      continue;
    }

    const clientId = (row.clientId || row.idClient) as string;
    const productId = (row.productId || row.idProduit) as string;
    const type = (row.type?.toUpperCase() || 'CART_ADD') as InteractionType;
    const score = row.score ?? 0;

    try {
      if (dryRun) {
        console.log(`[DRY RUN] Row ${rowNum}: ${type} (${clientId} → ${productId})`);
        imported++;
      } else {
        // Verify client & product exist
        const [client, product] = await Promise.all([
          prisma.client.findUnique({ where: { idClient: clientId } }),
          prisma.produit.findUnique({ where: { idProduit: productId } }),
        ]);

        if (!client) {
          errors.push({
            row: rowNum,
            error: `Client not found: ${clientId}`,
            data: row,
          });
          skipped++;
          continue;
        }

        if (!product) {
          errors.push({
            row: rowNum,
            error: `Product not found: ${productId}`,
            data: row,
          });
          skipped++;
          continue;
        }

        // Create interaction
        await prisma.interaction.create({
          data: {
            idClient: clientId,
            idProduit: productId,
            type,
            score,
            createdAt: row.createdAt ? new Date(row.createdAt) : new Date(),
          },
        });

        console.log(`✅ Row ${rowNum}: ${type} (${clientId} → ${productId})`);
        imported++;
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      errors.push({ row: rowNum, error: msg, data: row });
      skipped++;
    }
  }

  return { total: rows.length, imported, skipped, errors };
}

// ============================================================================
// PARSE ARGUMENTS
// ============================================================================
function parseArgs(): Args {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    console.error('Usage: npx ts-node scripts/import-embeddings-interactions.ts <file.xlsx> [--dry-run] [--pkl-dir=path]');
    process.exit(1);
  }

  return {
    filePath: args[0],
    dryRun: args.includes('--dry-run'),
    pklDir: (args.find(a => a.startsWith('--pkl-dir='))?.split('=')[1]) ||
            path.resolve(process.cwd(), 'recommender-data'),
  };
}

// ============================================================================
// MAIN
// ============================================================================
async function main() {
  const { filePath, dryRun, pklDir } = parseArgs();

  console.log('\n╔════════════════════════════════════════════════════════╗');
  console.log('║   Embeddings & Interactions Importer                   ║');
  console.log('╚════════════════════════════════════════════════════════╝');
  console.log(`\nFile: ${filePath}`);
  console.log(`PKL Dir: ${pklDir}`);
  console.log(`Mode: ${dryRun ? '🧪 DRY RUN' : '⚡ LIVE'}\n`);

  try {
    // Process embeddings
    const embeds = await processEmbeddings(pklDir, dryRun);

    // Process interactions
    const inters = await processInteractions(filePath, dryRun);

    // Summary
    console.log('\n╔════════════════════════════════════════════════════════╗');
    console.log('║   SUMMARY                                              ║');
    console.log('╚════════════════════════════════════════════════════════╝\n');

    console.log(`📦 Embeddings:`);
    console.log(`   ✅ Processed: ${embeds.processed.length}`);
    if (embeds.failed.length > 0) {
      console.log(`   ❌ Failed: ${embeds.failed.length}`);
      embeds.failed.forEach(f => console.log(`      • ${f.file}: ${f.error}`));
    }

    console.log(`\n📊 Interactions:`);
    console.log(`   📈 Total: ${inters.total}`);
    console.log(`   ✅ Imported: ${inters.imported}`);
    console.log(`   ⏭️  Skipped: ${inters.skipped}`);
    console.log(`   ❌ Errors: ${inters.errors.length}`);

    if (inters.errors.length > 0) {
      console.log(`\n⚠️  Issues:\n`);
      inters.errors.slice(0, 10).forEach(err => {
        console.log(`   Row ${err.row}: ${err.error}`);
      });
      if (inters.errors.length > 10) {
        console.log(`   ... and ${inters.errors.length - 10} more`);
      }
    }

    console.log(`\n${dryRun ? '✨ DRY RUN' : '✅ IMPORT'} COMPLETE\n`);

    await prisma.$disconnect();
    process.exit(inters.errors.length > 0 ? 1 : 0);
  } catch (error) {
    console.error('\n❌ Fatal error:', error);
    await prisma.$disconnect();
    process.exit(1);
  }
}

main();