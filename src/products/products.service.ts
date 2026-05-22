import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InteractionType, Prisma, RoleUtilisateur } from '@prisma/client';
import { prisma } from '../prisma.client';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-products.dto';
import { ListProductsDto } from './dto/list-product.dto';
import { UploadedImageFile } from '../types/uploadFile.type';
import { Parser } from 'json2csv';
import ExcelJS from 'exceljs';
import { toProductResponse } from './mappers/products.mapper';
import { RecommandationsService } from '../recommandations/recommandations.service';
import { InteractionService } from '../recommandations/interaction/interaction.service';

@Injectable()
export class ProductsService {
  private readonly prisma = prisma;
  private readonly logger = new Logger(ProductsService.name);

  constructor(
    private readonly cloudinaryService: CloudinaryService,
    private readonly recommandationsService: RecommandationsService,
    private readonly interactionService: InteractionService,
  ) {}

  async create(
    gerantUserId: string,
    dto: CreateProductDto,
    file?: UploadedImageFile,
  ) {
    const idGerant = await this.ensureGerant(gerantUserId);

    const imageUrl = file
      ? (await this.cloudinaryService.uploadProductImage(file)).url
      : (dto.imageP ?? null);

    try {
      return await this.prisma.produit.create({
        data: {
          idGerant,
          nomProduit: dto.nomProduit,
          barcodeP: dto.barcodeP,
          prixP: dto.prixP,
          imageP: imageUrl,
          instock: dto.instock,
          quantite: dto.quantite ?? 0,
          poids: dto.poids,
          rayon: dto.rayon,
          categorie: dto.categorie,
          evenement: dto.evenement,
          proteins: dto.proteins,
          glucides: dto.glucides,
          lipides: dto.lipides,
          labelsAlimentaires: dto.labelsAlimentaires ?? [],
          ingredients: dto.ingredients ?? [],
          vectorEmbeddingsP: dto.vectorEmbeddingsP ?? [],
          noteGenerale: dto.noteGenerale ?? 0,
          nombreAvis: 0,
        },
      });
    } catch (error: unknown) {
      this.handlePrismaError(error);
    }
  }

  async findAll(filters: ListProductsDto) {
    const noteFilter =
      filters.minNoteGenerale !== undefined ||
      filters.maxNoteGenerale !== undefined
        ? {
            noteGenerale: {
              ...(filters.minNoteGenerale !== undefined
                ? { gte: filters.minNoteGenerale }
                : {}),
              ...(filters.maxNoteGenerale !== undefined
                ? { lte: filters.maxNoteGenerale }
                : {}),
            },
          }
        : {};

    const where: Prisma.ProduitWhereInput = {
      ...(filters.categorie ? { categorie: filters.categorie } : {}),
      ...(filters.evenement ? { evenement: filters.evenement } : {}),
      ...(filters.rayon ? { rayon: filters.rayon } : {}),
      ...(filters.instock !== undefined ? { instock: filters.instock } : {}),
      ...(filters.labelAlimentaire
        ? { labelsAlimentaires: { has: filters.labelAlimentaire } }
        : {}),
      ...noteFilter,
    };

    const products = await this.prisma.produit.findMany({
      where,
      orderBy: { nomProduit: 'asc' },
    });

    return products.map(toProductResponse);
  }

  async findOne(idProduit: string) {
    const product = await this.prisma.produit.findUnique({
      where: { idProduit },
    });

    if (!product) {
      throw new NotFoundException('Produit not found');
    }

    return toProductResponse(product);
  }

  async update(gerantUserId: string, idProduit: string, dto: UpdateProductDto) {
    const idGerant = await this.ensureGerant(gerantUserId);
    await this.ensureManagedProduct(idProduit, idGerant);

    const data: Prisma.ProduitUpdateInput = {
      nomProduit: dto.nomProduit,
      barcodeP: dto.barcodeP,
      prixP: dto.prixP,
      instock: dto.instock,
      quantite: dto.quantite,
      poids: dto.poids,
      rayon: dto.rayon,
      categorie: dto.categorie,
      evenement: dto.evenement,
      proteins: dto.proteins,
      glucides: dto.glucides,
      lipides: dto.lipides,
      labelsAlimentaires: dto.labelsAlimentaires
        ? { set: dto.labelsAlimentaires }
        : undefined,
      ingredients: dto.ingredients ? { set: dto.ingredients } : undefined,
      vectorEmbeddingsP: dto.vectorEmbeddingsP
        ? { set: dto.vectorEmbeddingsP }
        : undefined,
      noteGenerale: dto.noteGenerale,
    };

    try {
      return await this.prisma.produit.update({
        where: { idProduit },
        data,
      });
    } catch (error: unknown) {
      this.handlePrismaError(error);
    }
  }

  async remove(gerantUserId: string, idProduit: string) {
    const idGerant = await this.ensureGerant(gerantUserId);
    await this.ensureManagedProduct(idProduit, idGerant);

    await this.prisma.produit.delete({
      where: { idProduit },
    });

    return { message: 'Produit deleted successfully' };
  }

  async uploadImage(file: UploadedImageFile) {
    const { url } = await this.cloudinaryService.uploadProductImage(file);
    return { imageP: url };
  }

  async updateProductImage(
    gerantUserId: string,
    idProduit: string,
    file: UploadedImageFile,
  ) {
    const idGerant = await this.ensureGerant(gerantUserId);
    await this.ensureManagedProduct(idProduit, idGerant);

    const { url } = await this.cloudinaryService.uploadProductImage(file);
    console.log('UPLOAD RESULT:', url);
    return this.prisma.produit.update({
      where: { idProduit },
      data: { imageP: url },
    });
  }

  private async ensureGerant(gerantUserId: string): Promise<string> {
    const user = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur: gerantUserId },
      include: { gerant: true },
    });

    if (!user || user.role !== RoleUtilisateur.GERANT || !user.gerant) {
      throw new ForbiddenException('Only gerant can manage products');
    }

    return user.gerant.idGerant;
  }

  private async ensureManagedProduct(idProduit: string, idGerant: string) {
    const product = await this.prisma.produit.findUnique({
      where: { idProduit },
      select: { idProduit: true, idGerant: true },
    });

    if (!product) {
      throw new NotFoundException('Produit not found');
    }

    if (product.idGerant !== idGerant) {
      throw new ForbiddenException('You can only manage your own products');
    }
  }

  private handlePrismaError(error: unknown): never {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictException('barcodeP already exists');
    }

    throw error;
  }

  private mapProductForExport(p: {
    idProduit: string;
    nomProduit: string;
    barcodeP: string;
    prixP: number;
    imageP: string | null;
    instock: string;
    quantite: number;
    poids: number;
    rayon: string;
    categorie: string;
    labelsAlimentaires: string[];
    ingredients: string[];
    vectorEmbeddingsP: number[];
    noteGenerale: number;
  }) {
    return {
      idProduit: p.idProduit,
      nomProduit: p.nomProduit,
      barcodeP: p.barcodeP,
      prixP: p.prixP,
      imageP: p.imageP ?? '',
      instock: p.instock,
      quantite: p.quantite,
      poids: p.poids,
      rayon: p.rayon,
      categorie: p.categorie,
      labelsAlimentaires: p.labelsAlimentaires.join(','),
      ingredients: p.ingredients.join(','),
      vectorEmbeddingsP: JSON.stringify(p.vectorEmbeddingsP ?? []),
      noteGenerale: p.noteGenerale,
    };
  }

  async exportProductsCsv(filters: ListProductsDto) {
    const products = await this.findAll(filters);
    const rows = products.map((p) => this.mapProductForExport(p));

    const fields = [
      'idProduit',
      'nomProduit',
      'barcodeP',
      'prixP',
      'imageP',
      'instock',
      'quantite',
      'poids',
      'rayon',
      'categorie',
      'labelsAlimentaires',
      'ingredients',
      'vectorEmbeddingsP',
      'noteGenerale',
    ];

    const parser = new Parser({ fields });
    const csv = parser.parse(rows);

    const filename = `produits_${new Date().toISOString().slice(0, 10)}.csv`;
    return { filename, csv };
  }

  async exportProductsExcel(filters: ListProductsDto) {
    const products = await this.findAll(filters);
    const rows = products.map((p) => this.mapProductForExport(p));

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Produits');

    sheet.columns = [
      { header: 'idProduit', key: 'idProduit', width: 20 },
      { header: 'nomProduit', key: 'nomProduit', width: 30 },
      { header: 'barcodeP', key: 'barcodeP', width: 20 },
      { header: 'prixP', key: 'prixP', width: 10 },
      { header: 'imageP', key: 'imageP', width: 40 },
      { header: 'instock', key: 'instock', width: 10 },
      { header: 'quantite', key: 'quantite', width: 10 },
      { header: 'poids', key: 'poids', width: 10 },
      { header: 'rayon', key: 'rayon', width: 8 },
      { header: 'categorie', key: 'categorie', width: 15 },
      { header: 'labelsAlimentaires', key: 'labelsAlimentaires', width: 25 },
      { header: 'ingredients', key: 'ingredients', width: 25 },
      { header: 'vectorEmbeddingsP', key: 'vectorEmbeddingsP', width: 40 },
      { header: 'noteGenerale', key: 'noteGenerale', width: 12 },
    ];

    rows.forEach((r) => sheet.addRow(r));

    const buffer = await workbook.xlsx.writeBuffer();
    const filename = `produits_${new Date().toISOString().slice(0, 10)}.xlsx`;

    return { filename, buffer: Buffer.from(buffer) };
  }

  async rateProduct(idUtilisateur: string, idProduit: string, note: number) {
    const user = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur },
      include: { client: true },
    });
    if (!user?.client) {
      throw new ForbiddenException('Only clients can rate products');
    }

    const idClient = user.client.idClient;

    const product = await this.prisma.produit.findUnique({
      where: { idProduit },
    });
    if (!product) throw new NotFoundException('Produit not found');

    await this.prisma.clientProduit.upsert({
      where: { idClient_idProduit: { idClient, idProduit } },
      create: { idClient, idProduit, note },
      update: { note },
    });

    const agg = await this.prisma.clientProduit.aggregate({
      where: { idProduit },
      _avg: { note: true },
      _count: { note: true },
    });

    const updatedProduct = await this.prisma.produit.update({
      where: { idProduit },
      data: {
        noteGenerale: agg._avg.note ?? 0,
        nombreAvis: agg._count.note,
      },
    });

    // ─────────────────────────────────────────────────────────
    // NEW: Log RATING interaction
    // ─────────────────────────────────────────────────────────
    await this.interactionService.logInteraction(
      idClient,
      idProduit,
      InteractionType.RATING,
      Math.min(note, 5),
    );

    await this.refreshRecommendationsAfterRating(idUtilisateur, idClient);

    return updatedProduct;
  }

  private async refreshRecommendationsAfterRating(
    userId: string,
    clientId: string,
  ): Promise<void> {
    try {
      const activePanier = await this.prisma.panier.findFirst({
        where: { idClient: clientId, status: 'ACTIVE' },
        include: { produitPaniers: true },
        orderBy: { dateCreation: 'desc' },
      });

      if (activePanier) {
        await this.recommandationsService.buildTriggeredRecommendationForPanier(
          userId,
          activePanier.idPanier,
        );
        return;
      }

      await this.recommandationsService.getClientRecommendations(
        userId,
        clientId,
        {
          basket_ids: [],
          k: 7,
        },
      );
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Failed to refresh recommendations after rating for client ${clientId}: ${detail}`,
      );
    }
  }

  async findByBarcode(barcode: string) {
    const product = await this.prisma.produit.findUnique({
      where: { barcodeP: barcode },
    });

    if (!product) {
      throw new NotFoundException('Produit not found');
    }

    return toProductResponse(product);
  }
}
