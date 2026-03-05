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
        client: true,
        gerant: true,
        employe: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return users.map((user) => this.sanitizeUser(user));
  }

  async listClients(gerantUserId: string) {
    await this.ensureGerant(gerantUserId);

    const users = await this.prisma.utilisateur.findMany({
      where: { role: RoleUtilisateur.CLIENT },
      include: {
        client: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return users.map((user) => this.sanitizeUser(user));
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

    return users.map((user) => this.sanitizeUser(user));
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

    const user = await this.prisma.utilisateur.create({
      data: {
        prenom: dto.prenom,
        nom: dto.nom,
        email: dto.email,
        username: dto.username,
        numTelephone: dto.numTelephone ?? '',
        password: hashedPassword,
        role: RoleUtilisateur.EMPLOYE,
        emailVerified: true,
        employe: {
          create: {
            idGerant: gerantId,
            poste: dto.poste ?? Poste.CAISSIER,
          },
        },
      },
      include: {
        client: true,
        gerant: true,
        employe: true,
      },
    });

    return this.sanitizeUser(user);
  }

  async getProfile(userId: string) {
    const user = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur: userId },
      include: {
        client: true,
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
      include: { client: true },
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
      (dto.allergies || dto.preferences)
    ) {
      const shouldUpdateAllergies = dto.allergies !== undefined;
      const shouldUpdatePreferences = dto.preferences !== undefined;
      const preferenceIds = [...new Set(dto.preferences ?? [])];

      if (shouldUpdatePreferences && preferenceIds.length) {
        const existing = await this.prisma.produit.findMany({
          where: { idProduit: { in: preferenceIds } },
          select: { idProduit: true },
        });

        if (existing.length !== preferenceIds.length) {
          throw new BadRequestException(
            'One or more selected products do not exist',
          );
        }
      }

      await this.prisma.client.update({
        where: { idUtilisateur: userId },
        data: {
          allergies: shouldUpdateAllergies
            ? { set: dto.allergies ?? [] }
            : undefined,
          preferences: shouldUpdatePreferences
            ? { set: preferenceIds.map((idProduit) => ({ idProduit })) }
            : undefined,
        },
      });
    }

    return this.getProfile(userId);
  }

  async getManagedUserById(gerantUserId: string, targetUserId: string) {
    const gerantId = await this.ensureGerant(gerantUserId);
    const target = await this.getUserWithRelationsOrThrow(targetUserId);

    this.ensureGerantCanManageTarget(target, gerantId);

    return this.sanitizeUser(target);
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
      (dto.allergies !== undefined || dto.preferences !== undefined)
    ) {
      await this.updateClientFields(
        targetUserId,
        dto.allergies,
        dto.preferences,
      );
    }

    if (refreshed.role === RoleUtilisateur.EMPLOYE && dto.poste !== undefined) {
      await this.prisma.employe.update({
        where: { idUtilisateur: targetUserId },
        data: { poste: dto.poste },
      });
    }

    return this.sanitizeUser(
      await this.getUserWithRelationsOrThrow(targetUserId),
    );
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
        client: true,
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
    preferences?: UpdateProfileDto['preferences'],
  ) {
    const shouldUpdateAllergies = allergies !== undefined;
    const shouldUpdatePreferences = preferences !== undefined;
    const preferenceIds = [...new Set(preferences ?? [])];

    if (shouldUpdatePreferences && preferenceIds.length) {
      const existing = await this.prisma.produit.findMany({
        where: { idProduit: { in: preferenceIds } },
        select: { idProduit: true },
      });

      if (existing.length !== preferenceIds.length) {
        throw new BadRequestException(
          'One or more selected products do not exist',
        );
      }
    }

    await this.prisma.client.update({
      where: { idUtilisateur: userId },
      data: {
        allergies: shouldUpdateAllergies ? { set: allergies ?? [] } : undefined,
        preferences: shouldUpdatePreferences
          ? { set: preferenceIds.map((idProduit) => ({ idProduit })) }
          : undefined,
      },
    });
  }

  private sanitizeUser<T extends { password: string }>(user: T) {
    const { password, ...sanitized } = user;
    return sanitized;
  }
}
