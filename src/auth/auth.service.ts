import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import * as bcrypt from 'bcrypt';
import {
  Composants,
  RoleUtilisateur,
} from '@prisma/client';
import { prisma } from '../prisma.client';

type JwtPayload = {
  sub: string;
  email: string;
  role: RoleUtilisateur;
};

@Injectable()
export class AuthService {
  private readonly prisma = prisma;

  constructor(private readonly jwtService: JwtService) {}

  async register(dto: RegisterDto) {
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
        email: dto.email,
        username: dto.username,
        password: hashedPassword,
        prenom: dto.prenom ?? '',
        nom: dto.nom ?? '',
        numTelephone: dto.numTelephone ?? '',
        role: RoleUtilisateur.CLIENT,
        client: {
          create: {
            allergies: this.parseAllergies(dto.allergies),
            vectorEmbeddingsC: [],
          },
        },
      },
      include: {
        client: true,
        gerant: true,
        employe: true,
      },
    });

    const tokens = await this.generateTokens(
      user.idUtilisateur,
      user.email,
      user.role,
    );

    return {
      user: this.sanitizeUser(user),
      ...tokens,
    };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.utilisateur.findFirst({
      where: {
        OR: [{ email: dto.username }, { username: dto.username }],
      },
      include: {
        client: true,
        gerant: true,
        employe: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const passwordValid = await bcrypt.compare(dto.password, user.password);
    if (!passwordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const tokens = await this.generateTokens(
      user.idUtilisateur,
      user.email,
      user.role,
    );

    return {
      user: this.sanitizeUser(user),
      ...tokens,
    };
  }

  async refreshToken(refreshToken: string) {
    let payload: JwtPayload;

    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(refreshToken, {
        secret: this.getEnv('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const user = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur: payload.sub },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    return this.generateTokens(user.idUtilisateur, user.email, user.role);
  }

  async logout(_userId: string) {
    return { message: 'Logged out successfully' };
  }

  private async generateTokens(
    userId: string,
    email: string,
    role: RoleUtilisateur,
  ) {
    const payload: JwtPayload = { sub: userId, email, role };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.getEnv('JWT_SECRET'),
        expiresIn: '15m',
      }),
      this.jwtService.signAsync(payload, {
        secret: this.getEnv('JWT_REFRESH_SECRET'),
        expiresIn: '7d',
      }),
    ]);

    return { accessToken, refreshToken };
  }

  private parseAllergies(values?: string[]): Composants[] {
    if (!values?.length) return [];

    const map: Record<string, Composants> = {
      EAU: Composants.EAU,
      SUCRE: Composants.SUCRE,
      AROME: Composants.AROME,
      COLORANT: Composants.COLORANT,
    };

    const parsed = values.map((v) => map[v.trim().toUpperCase()]);
    if (parsed.some((v) => !v)) {
      throw new BadRequestException('Invalid allergies values');
    }

    return parsed as Composants[];
  }

  private sanitizeUser<T extends { password: string }>(user: T) {
    const { password, ...sanitized } = user;
    return sanitized;
  }

  private getEnv(name: 'JWT_SECRET' | 'JWT_REFRESH_SECRET'): string {
    const value = process.env[name];
    if (!value) {
      throw new BadRequestException(`${name} is not set`);
    }
    return value;
  }
}
