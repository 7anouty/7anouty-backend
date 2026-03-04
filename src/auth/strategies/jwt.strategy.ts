import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { RoleUtilisateur } from '@prisma/client';
import { prisma } from '../../prisma.client';

type JwtPayload = {
  sub: string;
  email: string;
  role: RoleUtilisateur;
};

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  private readonly prisma = prisma;

  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET || 'jwtSecretKeyyy',
    });
  }

  async validate(payload: JwtPayload) {
    const user = await this.prisma.utilisateur.findUnique({
      where: { idUtilisateur: payload.sub },
      include: {
        client: true,
        gerant: true,
        employe: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException();
    }

    return {
      sub: user.idUtilisateur,
      email: user.email,
      role: user.role,
      utilisateur: user,
    };
  }
}
