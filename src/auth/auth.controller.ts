import {
  Controller,
  Post,
  Body,
  HttpStatus,
  UseGuards,
  Get,
  Req,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { ResendVerificationDto } from './dto/resend-verification.dto';
import { sendResponse } from '../utils/response';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('register')
  async register(@Body() dto: RegisterDto, @Res() res: Response) {
    const data = await this.authService.register(dto);
    return sendResponse(res, HttpStatus.CREATED, true, data, 'Registration successful');
  }

  @Post('login')
  async login(@Body() dto: LoginDto, @Res() res: Response) {
    const data = await this.authService.login(dto);
    return sendResponse(res, HttpStatus.OK, true, data, 'Login successful');
  }

  @Post('refresh')
  async refresh(@Body() dto: RefreshTokenDto, @Res() res: Response) {
    const data = await this.authService.refreshToken(dto.refreshToken);
    return sendResponse(res, HttpStatus.OK, true, data, 'Token refreshed');
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  async logout(@Req() req, @Res() res: Response) {
    const data = await this.authService.logout(req.user.sub);
    return sendResponse(res, HttpStatus.OK, true, data, 'Logout successful');
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async getProfile(@Req() req, @Res() res: Response) {
    return sendResponse(res, HttpStatus.OK, true, req.user);
  }

  @Post('verify-email')
  async verifyEmail(@Body() dto: VerifyEmailDto, @Res() res: Response) {
    const data = await this.authService.verifyEmail(dto.token);
    return sendResponse(res, HttpStatus.OK, true, data, 'Email verified');
  }

  @Post('resend-verification')
  async resendVerification(@Body() dto: ResendVerificationDto, @Res() res: Response) {
    const data = await this.authService.resendVerification(dto.email);
    return sendResponse(res, HttpStatus.OK, true, data, 'Verification email sent');
  }
}
