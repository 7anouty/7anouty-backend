import { Module, forwardRef } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtModule } from '@nestjs/jwt';
import { JwtStrategy } from './strategies/jwt.strategy';
import { PassportModule } from '@nestjs/passport';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { MailService } from './mail.service';
import { RecommandationsModule } from '../recommandations/recommandations.module';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'jwtSecretKeyyy',
      signOptions: { expiresIn: '1h' },
    }),
    forwardRef(() => RecommandationsModule),
  ],
  providers: [AuthService, JwtStrategy, JwtAuthGuard, RolesGuard, MailService],
  controllers: [AuthController],
  exports: [JwtAuthGuard, RolesGuard, MailService],
})
export class AuthModule {}
