import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, RoleUtilisateur } from '@prisma/client';
import { prisma } from '../prisma.client';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-products.dto';
import { ListProductsDto } from './dto/list-product.dto';
import { UploadedImageFile } from '../types/uploadFile.type';

@Injectable()
export class ProductsService {
  private readonly prisma = prisma;

  constructor(private readonly cloudinaryService: CloudinaryService) {}

  async create(
    gerantUserId: string,
    dto: CreateProductDto,
    file?: UploadedImageFile,
  ) {
    const idGerant = await this.ensureGerant(gerantUserId);

    const imageUrl = file
      ? await this.cloudinaryService.uploadProductImage(file)
      : (dto.imageP ?? null);

    try {
      return await this.prisma.produit.create({
        data: {
          idGerant,
          nomProduit: dto.nomProduit,
          barcodeP: dto.barcodeP,
          prixP: dto.prixP,
          imageP: imageUrl,
          instock: dto.instock ?? true,
          quantite: dto.quantite ?? 0,
          poids: dto.poids,
          rayon: dto.rayon,
          categorie: dto.categorie,
          labelsAlimentaires: dto.labelsAlimentaires ?? [],
          ingredients: dto.ingredients ?? [],
          vectorEmbeddingsP: dto.vectorEmbeddingsP ?? [],
          noteGenerale: dto.noteGenerale ?? 0,
        },
      });
    } catch (error: unknown) {
      this.handlePrismaError(error);
    }
  }

  async findAll(filters: ListProductsDto) {
    const where: Prisma.ProduitWhereInput = {
      ...(filters.categorie ? { categorie: filters.categorie } : {}),
      ...(filters.rayon ? { rayon: filters.rayon } : {}),
      ...(filters.instock !== undefined ? { instock: filters.instock } : {}),
      ...(filters.labelAlimentaire
        ? { labelsAlimentaires: { has: filters.labelAlimentaire } }
        : {}),
    };

    return this.prisma.produit.findMany({
      where,
      orderBy: { nomProduit: 'asc' },
    });
  }

  async findOne(idProduit: string) {
    const product = await this.prisma.produit.findUnique({
      where: { idProduit },
    });

    if (!product) {
      throw new NotFoundException('Produit not found');
    }

    return product;
  }

  async update(gerantUserId: string, idProduit: string, dto: UpdateProductDto) {
    const idGerant = await this.ensureGerant(gerantUserId);
    await this.ensureManagedProduct(idProduit, idGerant);

    const data: Prisma.ProduitUpdateInput = {
      nomProduit: dto.nomProduit,
      barcodeP: dto.barcodeP,
      prixP: dto.prixP,
      imageP: dto.imageP,
      instock: dto.instock,
      quantite: dto.quantite,
      poids: dto.poids,
      rayon: dto.rayon,
      categorie: dto.categorie,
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
    const imageUrl = await this.cloudinaryService.uploadProductImage(file);
    return { imageP: imageUrl };
  }

  async updateProductImage(
    gerantUserId: string,
    idProduit: string,
    file: UploadedImageFile,
  ) {
    const idGerant = await this.ensureGerant(gerantUserId);
    await this.ensureManagedProduct(idProduit, idGerant);

    const imageUrl = await this.cloudinaryService.uploadProductImage(file);

    return this.prisma.produit.update({
      where: { idProduit },
      data: { imageP: imageUrl },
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
}
