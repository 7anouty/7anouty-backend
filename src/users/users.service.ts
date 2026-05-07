import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UpdateProfileDto } from '../auth/dto/update-profile.dto';
import { ManageUserDto } from './dto/manage-user.dto';
import { Poste, RoleUtilisateur } from '@prisma/client';
import { prisma } from '../prisma.client';
import { ListEmployeesDto } from '../auth/dto/list-employe.dto';
import * as bcrypt from 'bcrypt';
import { CreateEmployeeDto } from '../auth/dto/create-employe.dto';
import { toUserResponse } from './mappers/user.mapper';
import { toCreateEmployeeData } from './mappers/user-create.mapper';
import { ChangeCredentialsDto } from './dto/change-credentials.dto';

@Injectable()
export class UsersService {
  private readonly prisma = prisma;

  private async switchRoleByGerant(
    userId: string,
    currentRole: RoleUtilisateur,
    nextRole: RoleUtilisateur,
    gerantId: string,
    poste?: ManageUserDto['poste'],
  ) {
    if (nextRole === RoleUtilisateur.GERANT) {
      throw new ForbiddenException('Cannot set GERANT role from this endpoint');
    }

    if (currentRole === RoleUtilisateur.GERANT) {
      throw new ForbiddenException('GERANT role cannot be changed here');
    }

    if (currentRole === nextRole) return;

    await this.prisma.$transaction(async (tx) => {
      if (
        currentRole === RoleUtilisateur.CLIENT &&
        nextRole === RoleUtilisateur.EMPLOYE
      ) {
        await tx.client.deleteMany({ where: { idUtilisateur: userId } });

        await tx.employe.create({
          data: {
            idUtilisateur: userId,
            idGerant: gerantId,
            poste: poste ?? Poste.CAISSIER,
          },
        });
      } else if (
        currentRole === RoleUtilisateur.EMPLOYE &&
        nextRole === RoleUtilisateur.CLIENT
      ) {
        await tx.employe.deleteMany({ where: { idUtilisateur: userId } });

        await tx.client.create({
          data: {
            idUtilisateur: userId,
            allergies: [],
            vectorEmbeddingsC: [],
          },
        });
      } else {
        throw new BadRequestException(
          `Unsupported role transition: ${currentRole} -> ${nextRole}`,
        );
      }

      await tx.utilisateur.update({
        where: { idUtilisateur: userId },
        data: { role: nextRole },
      });
    });
  }

  async listManageableUsers(gerantUserId: string) {
    const gerantId = await this.ensureGerant(gerantUserId);

    const users = await this.prisma.utilisateur.findMany({
      where: {
        OR: [
          { role: RoleUtilisateur.CLIENT },
          {
            role: RoleUtilisateur.EMPLOYE,
            employe: {
              is: { idGerant: gerantId },
            },
          },
        ],
      },
      include: {
        client: {
          include: { _count: { select: { produitsPreferences: true } } },
        },
        employe: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return users.map(toUserResponse);
  }

  async listClients(gerantUserId: string) {
    await this.ensureGerant(gerantUserId);

    const users = await this.prisma.utilisateur.findMany({
      where: { role: RoleUtilisateur.CLIENT },
      include: {
        client: {
          include: { _count: { select: { produitsPreferences: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return users.map(toUserResponse);
  }

  async listEmployees(gerantUserId: string, query: ListEmployeesDto) {
    const gerantId = await this.ensureGerant(gerantUserId);

    const users = await this.prisma.utilisateur.findMany({
      where: {
        role: RoleUtilisateur.EMPLOYE,
        employe: {
          is: {
            idGerant: gerantId,
            ...(query.poste ? { poste: query.poste } : {}),
          },
        },
      },
      include: {
        employe: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return users.map(toUserResponse);
  }

  async createEmployeeByGerant(gerantUserId: string, dto: CreateEmployeeDto) {
    const gerantId = await this.ensureGerant(gerantUserId);

    const existing = await this.prisma.utilisateur.findFirst({
      where: {
        OR: [{ email: dto.email }, { username: dto.username }],
      },
    });

    if (existing?.email === dto.email) {
      throw new ConflictException('Email already exists');
    }

    if (existing?.username === dto.username) {
      throw new ConflictException('Username already exists');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);
    const data = toCreateEmployeeData(dto, gerantId, hashedPassword);
    const user = await this.prisma.utilisateur.create({
      data,
      include: {
        client: {
          include: { _count: { select: { produitsPreferences: true } } },
        },
        gerant: true,
        employe: true,
      },
    });

    return toUserResponse(user);
  }

  async getProfile(userId: string) {
    const user = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur: userId },
      include: {
        client: {
          include: { _count: { select: { produitsPreferences: true } } },
        },
        gerant: true,
        employe: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const { password, ...sanitized } = user;
    return sanitized;
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const user = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur: userId },
      include: {
        client: {
          include: {
            favoris: {
              select: {
                idProduit: true,
                nomProduit: true,
                imageUrl: true,
              },
            },
            _count: {
              select: {
                produitsPreferences: true,
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const userData = {
      prenom: dto.prenom,
      nom: dto.nom,
      numTelephone: dto.numTelephone,
    };

    if (Object.values(userData).some((value) => value !== undefined)) {
      await this.prisma.utilisateur.update({
        where: { idUtilisateur: userId },
        data: userData,
      });
    }

    if (
      user.role === RoleUtilisateur.CLIENT &&
      (dto.allergies !== undefined || dto.preferencesAlimentaires !== undefined)
    ) {
      await this.prisma.client.update({
        where: { idUtilisateur: userId },
        data: {
          allergies:
            dto.allergies !== undefined
              ? { set: dto.allergies ?? [] }
              : undefined,
          preferencesAlimentaires:
            dto.preferencesAlimentaires !== undefined
              ? { set: dto.preferencesAlimentaires ?? [] }
              : undefined,
        },
      });
    }

    const refreshed = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur: userId },
      include: {
        client: true,
        employe: true,
        gerant: true,
      },
    });

    if (!refreshed) {
      throw new NotFoundException('User not found after update');
    }

    return toUserResponse(refreshed);
  }

  async getManagedUserById(gerantUserId: string, targetUserId: string) {
    const gerantId = await this.ensureGerant(gerantUserId);
    const target = await this.getUserWithRelationsOrThrow(targetUserId);

    this.ensureGerantCanManageTarget(target, gerantId);

    return toUserResponse(target);
  }

  async updateUserByGerant(
    gerantUserId: string,
    targetUserId: string,
    dto: ManageUserDto,
  ) {
    const gerantId = await this.ensureGerant(gerantUserId);
    const target = await this.getUserWithRelationsOrThrow(targetUserId);

    this.ensureGerantCanManageTarget(target, gerantId);

    const userData = {
      prenom: dto.prenom,
      nom: dto.nom,
      numTelephone: dto.numTelephone,
      email: dto.email,
      username: dto.username,
    };

    if (Object.values(userData).some((value) => value !== undefined)) {
      await this.prisma.utilisateur.update({
        where: { idUtilisateur: targetUserId },
        data: userData,
      });
    }

    if (dto.role !== undefined && dto.role !== target.role) {
      await this.switchRoleByGerant(
        targetUserId,
        target.role,
        dto.role,
        gerantId,
        dto.poste,
      );
    }

    const refreshed = await this.getUserWithRelationsOrThrow(targetUserId);

    if (
      refreshed.role === RoleUtilisateur.CLIENT &&
      (dto.allergies !== undefined ||
        dto.preferencesAlimentaires !== undefined ||
        dto.solde !== undefined ||
        dto.points !== undefined)
    ) {
      await this.prisma.client.update({
        where: { idUtilisateur: targetUserId },
        data: {
          allergies:
            dto.allergies !== undefined
              ? { set: dto.allergies ?? [] }
              : undefined,
          preferencesAlimentaires:
            dto.preferencesAlimentaires !== undefined
              ? { set: dto.preferencesAlimentaires ?? [] }
              : undefined,
          solde: dto.solde,
          points: dto.points,
        },
      });
    }

    if (refreshed.role === RoleUtilisateur.EMPLOYE && dto.poste !== undefined) {
      await this.prisma.employe.update({
        where: { idUtilisateur: targetUserId },
        data: { poste: dto.poste },
      });
    }

    return toUserResponse(target);
  }

  async deleteUserByGerant(gerantUserId: string, targetUserId: string) {
    const gerantId = await this.ensureGerant(gerantUserId);
    const target = await this.getUserWithRelationsOrThrow(targetUserId);

    this.ensureGerantCanManageTarget(target, gerantId);

    await this.prisma.utilisateur.delete({
      where: { idUtilisateur: targetUserId },
    });

    return { message: 'User deleted successfully' };
  }

  private async ensureGerant(gerantUserId: string): Promise<string> {
    const user = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur: gerantUserId },
      include: { gerant: true },
    });

    if (!user || user.role !== RoleUtilisateur.GERANT || !user.gerant) {
      throw new ForbiddenException('Only gerant can manage users');
    }

    return user.gerant.idGerant;
  }

  private async getUserWithRelationsOrThrow(userId: string) {
    const user = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur: userId },
      include: {
        client: {
          include: { _count: { select: { produitsPreferences: true } } },
        },
        gerant: true,
        employe: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  private ensureGerantCanManageTarget(
    target: {
      role: RoleUtilisateur;
      employe: { idGerant: string } | null;
    },
    gerantId: string,
  ) {
    if (target.role === RoleUtilisateur.GERANT) {
      throw new ForbiddenException('Gerant accounts cannot be managed here');
    }

    if (
      target.role === RoleUtilisateur.EMPLOYE &&
      (!target.employe || target.employe.idGerant !== gerantId)
    ) {
      throw new ForbiddenException('You can only manage your own employees');
    }
  }

  private async updateClientFields(
    userId: string,
    allergies?: UpdateProfileDto['allergies'],
    preferencesAlimentaires?: UpdateProfileDto['preferencesAlimentaires'],
  ) {
    const shouldUpdateAllergies = allergies !== undefined;
    const shouldUpdatePreferencesAlimentaires =
      preferencesAlimentaires !== undefined;

    await this.prisma.client.update({
      where: { idUtilisateur: userId },
      data: {
        allergies: shouldUpdateAllergies ? { set: allergies ?? [] } : undefined,
        preferencesAlimentaires: shouldUpdatePreferencesAlimentaires
          ? { set: preferencesAlimentaires ?? [] }
          : undefined,
      },
    });
  }

  async changeCredentials(userId: string, dto: ChangeCredentialsDto) {
    const user = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // 🔐 Handle username change
    if (dto.username && dto.username !== user.username) {
      const existing = await this.prisma.utilisateur.findUnique({
        where: { username: dto.username },
      });

      if (existing) {
        throw new ConflictException('Username already taken');
      }
    }

    // 🔐 Handle password change
    let hashedPassword: string | undefined;

    if (dto.newPassword) {
      if (!dto.currentPassword) {
        throw new BadRequestException('Current password is required');
      }

      const isMatch = await bcrypt.compare(dto.currentPassword, user.password);

      if (!isMatch) {
        throw new ForbiddenException('Current password is incorrect');
      }

      hashedPassword = await bcrypt.hash(dto.newPassword, 10);
    }

    const updated = await this.prisma.utilisateur.update({
      where: { idUtilisateur: userId },
      data: {
        username: dto.username ?? undefined,
        password: hashedPassword ?? undefined,
      },
    });

    return {
      message: 'Credentials updated successfully',
      username: updated.username,
    };
  }

  async addFavoriteProduct(userId: string, productId: string) {
    const product = await this.prisma.produit.findUnique({
      where: { idProduit: productId },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const client = await this.prisma.client.findUnique({
      where: { idUtilisateur: userId },
    });

    if (!client) {
      throw new ForbiddenException('Only clients can have favorites');
    }

    await this.prisma.client.update({
      where: { idUtilisateur: userId },
      data: {
        favoris: {
          connect: {
            idProduit: productId,
          },
        },
      },
    });

    return { message: 'Product added to favorites' };
  }

  async removeFavoriteProduct(userId: string, productId: string) {
    const client = await this.prisma.client.findUnique({
      where: { idUtilisateur: userId },
    });

    if (!client) {
      throw new ForbiddenException('Only clients can have favorites');
    }

    await this.prisma.client.update({
      where: { idUtilisateur: userId },
      data: {
        favoris: {
          disconnect: {
            idProduit: productId,
          },
        },
      },
    });

    return { message: 'Product removed from favorites' };
  }

  async getFavoriteProducts(userId: string) {
    const client = await this.prisma.client.findUnique({
      where: { idUtilisateur: userId },
      include: {
        favoris: true,
      },
    });

    if (!client) {
      throw new ForbiddenException('Only clients can have favorites');
    }

    return client.favoris;
  }
}
