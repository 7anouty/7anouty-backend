import {
  Controller,
  Post,
  Body,
  HttpStatus,
  UseGuards,
  Get,
  Req,
  Res,
  Patch,
  NotFoundException,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { ResendVerificationDto } from './dto/resend-verification.dto';
import { sendResponse } from '../utils/response';
import { SkipThrottle } from '@nestjs/throttler';
import { prisma } from '../prisma.client';
import type { AuthenticatedRequest } from '../types/authReq.type';
import { StatusCodes } from 'http-status-codes';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @SkipThrottle()
  @Post('register')
  @ApiOperation({ summary: 'Register new client' })
  @ApiBody({
    type: RegisterDto,
    examples: {
      default: {
        summary: 'Basic registration',
        value: {
          email: 'john@example.com',
          username: 'johnDoe',
          password: 'P@ssw0rd1',
          prenom: 'John',
          nom: 'Doe',
          numTelephone: '0550123456',
          allergies: ['EAU'],
          preferencesAlimentaires: ['BIO', 'SANS_GLUTEN'],
        },
      },
    },
  })
  @ApiResponse({
    status: 201,
    description: 'Registration successful',
    schema: {
      example: {
        success: true,
        message: 'Registration successful',
        data: {
          message: 'Registration successful. Please verify your email.',
          user: {
            idUtilisateur: 'cmxx123...',
            email: 'john@example.com',
            username: 'johnDoe',
            role: 'CLIENT',
          },
        },
      },
    },
  })
  async register(@Body() dto: RegisterDto, @Res() res: Response) {
    const data = await this.authService.register(dto);
    return sendResponse(
      res,
      HttpStatus.CREATED,
      true,
      data,
      'Registration successful',
    );
  }

  @SkipThrottle()
  @Post('login')
  @ApiOperation({ summary: 'Login with username/email + password' })
  @ApiBody({
    type: LoginDto,
    examples: {
      default: {
        summary: 'Login',
        value: {
          username: 'johnDoe',
          password: 'P@ssw0rd1',
          rememberMe: false,
        },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Login successful',
    schema: {
      example: {
        success: true,
        message: 'Login successful',
        data: {
          user: {
            idUtilisateur: 'cmxx123...',
            email: 'john@example.com',
            username: 'johnDoe',
            role: 'CLIENT',
          },
          redirectTo: 'mobile',
          recommendationPanierId: 'cmpan123',
          panierId: 'cmpan123',
          recommendations: {
            clientId: 'cmclient123',
            productIds: ['cmprod1', 'cmprod2'],
            scores: [
              { productId: 'cmprod1', score: 0.91 },
              { productId: 'cmprod2', score: 0.84 },
            ],
            cached: false,
            generatedAt: '2026-05-16T22:30:00.000Z',
          },
          accessToken: 'eyJhbGciOi...',
          refreshToken: 'eyJhbGciOi...',
        },
      },
    },
  })
  async login(@Body() dto: LoginDto, @Res() res: Response) {
    const data = await this.authService.login(dto);
    return sendResponse(res, HttpStatus.OK, true, data, 'Login successful');
  }

  @SkipThrottle()
  @Post('refresh')
  @ApiOperation({ summary: 'Refresh access token' })
  @ApiBody({
    type: RefreshTokenDto,
    examples: {
      default: {
        summary: 'Refresh token',
        value: {
          refreshToken: 'eyJhbGciOi...',
        },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Token refreshed',
    schema: {
      example: {
        success: true,
        message: 'Token refreshed',
        data: {
          accessToken: 'eyJhbGciOi...',
          refreshToken: 'eyJhbGciOi...',
        },
      },
    },
  })
  async refresh(@Body() dto: RefreshTokenDto, @Res() res: Response) {
    const data = await this.authService.refreshToken(dto.refreshToken);
    return sendResponse(res, HttpStatus.OK, true, data, 'Token refreshed');
  }

  @SkipThrottle()
  @Post('logout')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Logout current user' })
  @ApiResponse({
    status: 200,
    description: 'Logout successful',
    schema: {
      example: {
        success: true,
        message: 'Logout successful',
        data: { message: 'Logged out successfully' },
      },
    },
  })
  async logout(@Req() req, @Res() res: Response) {
    const data = await this.authService.logout(req.user.sub);
    return sendResponse(res, HttpStatus.OK, true, data, 'Logout successful');
  }

  @SkipThrottle()
  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current user profile (from JWT)' })
  @ApiResponse({
    status: 200,
    description: 'Current user',
    schema: {
      example: {
        success: true,
        message: 'Operation successful',
        data: {
          sub: 'cmxx123...',
          email: 'john@example.com',
          role: 'CLIENT',
          utilisateur: {
            idUtilisateur: 'cmxx123...',
            email: 'john@example.com',
            username: 'johnDoe',
            role: 'CLIENT',
          },
        },
      },
    },
  })
  async getProfile(@Req() req, @Res() res: Response) {
    return sendResponse(res, HttpStatus.OK, true, req.user);
  }

  @SkipThrottle()
  @Post('verify-email')
  @ApiOperation({ summary: 'Verify email with token' })
  @ApiBody({
    type: VerifyEmailDto,
    examples: {
      default: {
        summary: 'Verify token',
        value: {
          token: '7f3a1c...token...',
        },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Email verified',
    schema: {
      example: {
        success: true,
        message: 'Email verified',
        data: { message: 'Email verified successfully' },
      },
    },
  })
  async verifyEmail(@Body() dto: VerifyEmailDto, @Res() res: Response) {
    const data = await this.authService.verifyEmail(dto.token);
    return sendResponse(res, HttpStatus.OK, true, data, 'Email verified');
  }

  @SkipThrottle()
  @Post('resend-verification')
  @ApiOperation({ summary: 'Resend verification email' })
  @ApiBody({
    type: ResendVerificationDto,
    examples: {
      default: {
        summary: 'Resend',
        value: {
          email: 'john@example.com',
        },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Verification email sent',
    schema: {
      example: {
        success: true,
        message: 'Verification email sent',
        data: { message: 'Verification email sent.' },
      },
    },
  })
  async resendVerification(
    @Body() dto: ResendVerificationDto,
    @Res() res: Response,
  ) {
    const data = await this.authService.resendVerification(dto.email);
    return sendResponse(
      res,
      HttpStatus.OK,
      true,
      data,
      'Verification email sent',
    );
  }

  @Patch('push-token')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({
    summary: 'Save Expo push token for the current client',
    description:
      "Store the client's Expo push token for receiving offer notifications",
  })
  @ApiBody({
    schema: {
      example: {
        expoPushToken: 'ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxxxxxxxxx]',
      },
      properties: {
        expoPushToken: {
          type: 'string',
          description: 'Expo push token from mobile app',
        },
      },
    },
  })
  async savePushToken(
    @Req() req: AuthenticatedRequest,
    @Body('expoPushToken') token: string,
    @Res() res: Response,
  ) {
    // Find client by user ID
    const client = await prisma.client.findUnique({
      where: { idUtilisateur: req.user.sub },
    });

    if (!client) {
      throw new NotFoundException('Client not found');
    }

    await prisma.client.update({
      where: { idClient: client.idClient },
      data: { expoPushToken: token },
    });

    return sendResponse(
      res,
      StatusCodes.OK,
      true,
      null,
      'Push token saved successfully',
    );
  }
}
