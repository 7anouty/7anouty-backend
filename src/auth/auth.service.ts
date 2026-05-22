import {
  Inject,
  Injectable,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
  forwardRef,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import * as bcrypt from 'bcrypt';
import { Composants, RoleUtilisateur } from '@prisma/client';
import { prisma } from '../prisma.client';
import { randomBytes } from 'crypto';
import { MailService } from './mail.service';
import { toUserResponse } from '../users/mappers/user.mapper';
import { RecommandationsService } from '../recommandations/recommandations.service';

type JwtPayload = {
  sub: string;
  email: string;
  role: RoleUtilisateur;
  rememberMe?: boolean;
};

@Injectable()
export class AuthService {
  private readonly prisma = prisma;

  constructor(
    private readonly jwtService: JwtService,
    private readonly mailService: MailService,
    @Inject(forwardRef(() => RecommandationsService))
    private readonly recommandationsService: RecommandationsService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.prisma.utilisateur.findFirst({
      where: { OR: [{ email: dto.email }, { username: dto.username }] },
    });

    if (existing?.email === dto.email) {
      throw new ConflictException('Email already exists');
    }
    if (existing?.username === dto.username) {
      throw new ConflictException('Username already exists');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);
    const verificationToken = randomBytes(32).toString('hex');
    const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const user = await this.prisma.utilisateur.create({
      data: {
        email: dto.email,
        username: dto.username,
        password: hashedPassword,
        prenom: dto.prenom ?? '',
        nom: dto.nom ?? '',
        numTelephone: dto.numTelephone ?? '',
        role: RoleUtilisateur.CLIENT,
        emailVerified: false,
        emailVerificationToken: verificationToken,
        emailVerificationExpires: verificationExpires,
        client: {
          create: {
            allergies: dto.allergies ?? [],
            preferencesAlimentaires: dto.preferencesAlimentaires ?? [],
            vectorEmbeddingsC: [],
          },
        },
      },
      include: {
        client: {
          include: { _count: { select: { produitsPreferences: true } } },
        },
        gerant: true,
        employe: true,
      },
    });

    await this.mailService.sendVerificationEmail(user.email, verificationToken);

    return {
      message: 'Registration successful. Please verify your email.',
      user: toUserResponse(user),
    };
  }

  async login(dto: LoginDto) {
    const CADDIE_ID = 'cmoa8urxy000434wjtitwr3mj';

    const user = await this.prisma.utilisateur.findFirst({
      where: {
        OR: [{ email: dto.username }, { username: dto.username }],
      },
      include: {
        client: {
          include: {
            favoris: {
              select: {
                idProduit: true,
                nomProduit: true,
              },
            },
            _count: {
              select: {
                produitsPreferences: true,
              },
            },
          },
        },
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
      dto.rememberMe ?? false,
    );

    let triggeredRecommendation: Awaited<
      ReturnType<
        RecommandationsService['buildTriggeredRecommendationForPanier']
      >
    > | null = null;
    let recommendationPanierId: string | null = null;
    let panierId: string | null = null;

    if (user.role === RoleUtilisateur.CLIENT && user.client) {
      try {
        let panier = await this.prisma.panier.findFirst({
          where: {
            idClient: user.client.idClient,
            idCaddie: CADDIE_ID,
            status: 'ACTIVE',
          },
          include: {
            produitPaniers: true,
          },
        });

        if (!panier) {
          panier = await this.prisma.panier.create({
            data: {
              idClient: user.client.idClient,
              idCaddie: CADDIE_ID,
              poidsTotale: 0,
              status: 'ACTIVE',
            },
            include: {
              produitPaniers: true,
            },
          });
        }

        if (panier) {
          recommendationPanierId = panier.idPanier;
          panierId = panier.idPanier;
          triggeredRecommendation =
            await this.recommandationsService.buildTriggeredRecommendationForPanier(
              user.idUtilisateur,
              panier.idPanier,
            );
        }
      } catch (error) {
        console.error('Failed to trigger recommendations on login:', error);
      }
    }

    return {
      user: toUserResponse(user),
      redirectTo: this.getRedirectTarget(user.role),
      recommendations: triggeredRecommendation,
      recommendationPanierId,
      panierId, 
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

    return this.generateTokens(
      user.idUtilisateur,
      user.email,
      user.role,
      payload.rememberMe ?? false,
    );
  }

  async verifyEmail(token: string) {
    const user = await this.prisma.utilisateur.findFirst({
      where: { emailVerificationToken: token },
    });

    if (
      !user ||
      !user.emailVerificationExpires ||
      user.emailVerificationExpires < new Date()
    ) {
      throw new BadRequestException('Invalid or expired verification token');
    }

    await this.prisma.utilisateur.update({
      where: { idUtilisateur: user.idUtilisateur },
      data: {
        emailVerified: true,
        emailVerificationToken: null,
        emailVerificationExpires: null,
      },
    });

    return { message: 'Email verified successfully' };
  }

  async resendVerification(email: string) {
    const user = await this.prisma.utilisateur.findUnique({
      where: { email },
    });

    if (!user) {
      return {
        message: 'If this email exists, a verification email was sent.',
      };
    }

    if (user.emailVerified) {
      return { message: 'Email already verified.' };
    }

    const verificationToken = randomBytes(32).toString('hex');
    const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await this.prisma.utilisateur.update({
      where: { idUtilisateur: user.idUtilisateur },
      data: {
        emailVerificationToken: verificationToken,
        emailVerificationExpires: verificationExpires,
      },
    });

    await this.mailService.sendVerificationEmail(user.email, verificationToken);

    return { message: 'Verification email sent.' };
  }

  async logout(_userId: string) {
    return { message: 'Logged out successfully' };
  }

  private async generateTokens(
    userId: string,
    email: string,
    role: RoleUtilisateur,
    rememberMe = false,
  ) {
    const payload: JwtPayload = { sub: userId, email, role, rememberMe };
    const refreshExpiresIn = rememberMe ? '30d' : '7d';

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.getEnv('JWT_SECRET'),
        expiresIn: '15m',
      }),
      this.jwtService.signAsync(payload, {
        secret: this.getEnv('JWT_REFRESH_SECRET'),
        expiresIn: refreshExpiresIn,
      }),
    ]);

    return { accessToken, refreshToken };
  }

  private getEnv(name: 'JWT_SECRET' | 'JWT_REFRESH_SECRET'): string {
    const value = process.env[name];
    if (!value) {
      throw new BadRequestException(`${name} is not set`);
    }
    return value;
  }
  private getRedirectTarget(role: RoleUtilisateur): 'mobile' | 'dashboard' {
    return role === RoleUtilisateur.GERANT ? 'dashboard' : 'mobile';
  }
}
