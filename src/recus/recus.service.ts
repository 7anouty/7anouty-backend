import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { RoleUtilisateur } from '@prisma/client';
import ExcelJS from 'exceljs';
import { Parser } from 'json2csv';
import PDFDocument from 'pdfkit';
import { MailService } from '../auth/mail.service';
import { prisma } from '../prisma.client';
import { CreateRecuDto } from './dto/create-recu.dto';
import { UpdateRecuDto } from './dto/update-recu.dto';
import {
  toCreateRecuData,
  toRecuResponse,
  toUpdateRecuData,
} from './mappers/recu.mapper';

@Injectable()
export class RecusService {
  constructor(private readonly mailService: MailService) {}

  private readonly prisma = prisma;

  async create(dto: CreateRecuDto) {
    const recu = await this.prisma.recu.create({
      data: toCreateRecuData(dto),
    });
    return toRecuResponse(recu);
  }

  async findAll() {
    const recus = await this.prisma.recu.findMany({
      orderBy: { dateR: 'desc' },

      include: {
        recuPaniers: {
          include: {
            panier: {
              include: {
                client: {
                  include: {
                    utilisateur: {
                      select: {
                        prenom: true,
                        nom: true,
                      },
                    },
                  },
                },

                produitPaniers: {
                  include: {
                    produit: true,
                  },
                },

                offrePaniers: {
                  include: {
                    offre: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    return recus.map((recu) => {
      const panier = recu.recuPaniers?.[0]?.panier;

      const client = panier?.client?.utilisateur;

      return {
        ...toRecuResponse(recu),

        client: client
          ? {
              firstName: client.prenom,
              lastName: client.nom,
            }
          : null,

        produits:
          panier?.produitPaniers.map((item) => ({
            idProduit: item.produit.idProduit,
            nomProduit: item.produit.nomProduit,
            imageP: item.produit.imageP,
            prixUnitaire: item.prixUnitaire,
            quantite: item.qte,
            subtotal: item.qte * item.prixUnitaire,
          })) || [],

        offres:
          panier?.offrePaniers.map((item) => ({
            idOffre: item.offre.idOffre,
            titreOffre: item.offre.titreOffre,
            quantite: item.qteOffre,
            prixTotal: item.prixTotalOffre,
          })) || [],
      };
    });
  }

  async findOne(idRecu: string) {
    const recu = await this.prisma.recu.findUnique({
      where: { idRecu },

      include: {
        recuPaniers: {
          include: {
            panier: {
              include: {
                client: {
                  include: {
                    utilisateur: {
                      select: {
                        prenom: true,
                        nom: true,
                      },
                    },
                  },
                },

                produitPaniers: {
                  include: {
                    produit: true,
                  },
                },

                offrePaniers: {
                  include: {
                    offre: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!recu) {
      throw new NotFoundException('Recu not found');
    }

    const panier = recu.recuPaniers?.[0]?.panier;

    const client = panier?.client?.utilisateur;

    return {
      ...toRecuResponse(recu),

      client: client
        ? {
            firstName: client.prenom,
            lastName: client.nom,
          }
        : null,

      produits:
        panier?.produitPaniers.map((item) => ({
          idProduit: item.produit.idProduit,
          nomProduit: item.produit.nomProduit,
          imageP: item.produit.imageP,
          prixUnitaire: item.prixUnitaire,
          quantite: item.qte,
          subtotal: item.qte * item.prixUnitaire,
        })) || [],

      offres:
        panier?.offrePaniers.map((item) => ({
          idOffre: item.offre.idOffre,
          titreOffre: item.offre.titreOffre,
          quantite: item.qteOffre,
          prixTotal: item.prixTotalOffre,
        })) || [],
    };
  }

  async update(idRecu: string, dto: UpdateRecuDto) {
    const recu = await this.prisma.recu.update({
      where: { idRecu },
      data: toUpdateRecuData(dto),
    });
    return toRecuResponse(recu);
  }

  async remove(idRecu: string) {
    const recu = await this.prisma.recu.findUnique({
      where: { idRecu },
    });

    if (!recu) throw new NotFoundException('Recu not found');

    await this.prisma.recu.delete({
      where: { idRecu },
    });

    return { message: 'Recu deleted successfully' };
  }

  async findByPanierForClient(userId: string, idPanier: string) {
    const { recu } = await this.getClientRecuByPanier(userId, idPanier);
    return toRecuResponse(recu);
  }

  async sendRecuByPanierForClient(userId: string, idPanier: string) {
    const { recu, email } = await this.getClientRecuByPanier(userId, idPanier);
    await this.sendRecuByEmail(recu.idRecu, email);

    return {
      message: 'Recu sent by email',
      idRecu: recu.idRecu,
      email,
    };
  }

  async exportRecusCsv() {
    const recus = await this.prisma.recu.findMany({
      orderBy: { dateR: 'desc' },
    });

    const rows = recus.map((r) => ({
      idRecu: r.idRecu,
      numRecu: r.numRecu,
      idTransaction: r.idTransaction,
      dateR: r.dateR,
      heureR: r.heureR,
      prix_total: r.prix_total,
    }));

    const fields = [
      'idRecu',
      'numRecu',
      'idTransaction',
      'dateR',
      'heureR',
      'prix_total',
    ];

    const parser = new Parser({ fields });
    const csv = parser.parse(rows);
    const filename = `recus_${new Date().toISOString().slice(0, 10)}.csv`;

    return { filename, csv };
  }

  async exportRecusExcel() {
    const recus = await this.prisma.recu.findMany({
      orderBy: { dateR: 'desc' },
    });

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Recus');

    sheet.columns = [
      { header: 'idRecu', key: 'idRecu', width: 20 },
      { header: 'numRecu', key: 'numRecu', width: 20 },
      { header: 'idTransaction', key: 'idTransaction', width: 25 },
      { header: 'dateR', key: 'dateR', width: 15 },
      { header: 'heureR', key: 'heureR', width: 15 },
      { header: 'prix_total', key: 'prix_total', width: 12 },
    ];

    recus.forEach((r) => sheet.addRow(r));

    const buffer = await workbook.xlsx.writeBuffer();
    const filename = `recus_${new Date().toISOString().slice(0, 10)}.xlsx`;

    return { filename, buffer: Buffer.from(buffer) };
  }

  async generateRecuPdf(idRecu: string) {
    const buffer = await this.buildRecuPdf(idRecu);
    const filename = `recu_${idRecu}.pdf`;
    return { filename, buffer };
  }

  async sendRecuByEmail(idRecu: string, email: string) {
    const { filename, buffer } = await this.generateRecuPdf(idRecu);

    await this.mailService.sendMail({
      to: email,
      subject: `Votre reçu ${idRecu}`,
      text: 'Veuillez trouver votre reçu en pièce jointe.',
      html: `<p>Voici votre reçu :</p><p><strong>${idRecu}</strong></p>`,
      attachments: [
        {
          filename,
          content: buffer,
        },
      ],
    });

    return { message: 'Recu sent by email' };
  }

  private async getClientRecuByPanier(userId: string, idPanier: string) {
    const user = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur: userId },
      include: { client: true },
    });

    if (!user || user.role !== RoleUtilisateur.CLIENT || !user.client) {
      throw new ForbiddenException('Only clients can access receipts');
    }

    const panier = await this.prisma.panier.findFirst({
      where: {
        idPanier,
        idClient: user.client.idClient,
      },
    });

    if (!panier) {
      throw new NotFoundException('Panier not found');
    }

    const link = await this.prisma.recuPanier.findUnique({
      where: { idPanier },
    });

    if (!link) {
      throw new NotFoundException('No recu for this panier');
    }

    const recu = await this.prisma.recu.findUnique({
      where: { idRecu: link.idRecu },
    });

    if (!recu) {
      throw new NotFoundException('Recu not found');
    }

    return {
      recu,
      email: user.email,
    };
  }

  private async buildRecuPdf(idRecu: string): Promise<Buffer> {
    const recu = await this.prisma.recu.findUnique({ where: { idRecu } });
    if (!recu) throw new NotFoundException('Recu not found');

    const link = await this.prisma.recuPanier.findFirst({
      where: { idRecu },
    });
    if (!link) throw new NotFoundException('Panier link not found');

    const [produitItems, offreItems] = await this.prisma.$transaction([
      this.prisma.produitPanier.findMany({
        where: { idPanier: link.idPanier },
        include: { produit: true },
      }),
      this.prisma.offrePanier.findMany({
        where: { idPanier: link.idPanier },
        include: { offre: true },
      }),
    ]);

    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(c));

    doc.fontSize(18).text('RECU', { align: 'center' });
    doc.moveDown();

    doc.fontSize(12).text(`Numero: ${recu.numRecu}`);
    doc.text(`Transaction: ${recu.idTransaction}`);
    doc.text(`Date: ${recu.dateR.toISOString().slice(0, 10)}`);
    doc.text(`Heure: ${recu.heureR.toISOString().slice(11, 19)}`);
    doc.moveDown();

    doc.fontSize(12).text('Produits:');
    doc.moveDown(0.5);

    produitItems.forEach((i) => {
      doc.text(
        `${i.produit.nomProduit} x${i.qte} = ${i.qte * i.prixUnitaire} DA`,
      );
    });

    offreItems.forEach((o) => {
      doc.text(`${o.offre.titreOffre} x${o.qteOffre} = ${o.prixTotalOffre} DA`);
    });

    doc.moveDown();
    doc.fontSize(14).text(`TOTAL: ${recu.prix_total} DA`, { align: 'right' });
    doc.end();

    return await new Promise((resolve) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)));
    });
  }

  async getClientByRecuOrTransaction(params: {
    idRecu?: string;
    idTransaction?: string;
  }) {
    const { idRecu, idTransaction } = params;

    if (!idRecu && !idTransaction) {
      throw new ForbiddenException('Provide idRecu or idTransaction');
    }

    const recu = await this.prisma.recu.findFirst({
      where: {
        OR: [
          idRecu ? { idRecu } : undefined,
          idTransaction ? { idTransaction } : undefined,
        ].filter(Boolean) as any,
      },
      include: {
        recuPaniers: {
          include: {
            panier: {
              include: {
                client: {
                  include: {
                    utilisateur: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!recu) {
      throw new NotFoundException('Recu not found');
    }

    const client = recu.recuPaniers?.[0]?.panier?.client;

    if (!client?.utilisateur) {
      throw new NotFoundException('Client utilisateur not found for this recu');
    }

    return {
      idRecu: recu.idRecu,
      idTransaction: recu.idTransaction,
      client: {
        firstName: client.utilisateur.prenom,
        lastName: client.utilisateur.nom,
      },
    };
  }

  async sendRecuByIdForClient(userId: string, idRecu: string) {
    const user = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur: userId },
      include: { client: true },
    });

    if (!user || user.role !== RoleUtilisateur.CLIENT || !user.client) {
      throw new ForbiddenException('Only clients can access receipts');
    }

    const link = await this.prisma.recuPanier.findFirst({
      where: { idRecu },
    });

    if (!link) {
      throw new NotFoundException('No panier linked to this recu');
    }

    const panier = await this.prisma.panier.findFirst({
      where: {
        idPanier: link.idPanier,
        idClient: user.client.idClient,
      },
    });

    if (!panier) {
      throw new ForbiddenException('This recu does not belong to this client');
    }

    const recu = await this.prisma.recu.findUnique({
      where: { idRecu },
    });

    if (!recu) {
      throw new NotFoundException('Recu not found');
    }

    await this.sendRecuByEmail(idRecu, user.email);

    return {
      message: 'Recu sent by email',
      idRecu,
      email: user.email,
    };
  }
}
