import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { RoleUtilisateur } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UpdateProfileDto } from '../auth/dto/update-profile.dto';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { ManageUserDto } from './dto/manage-user.dto';
import { UsersService } from './users.service';
import type { AuthenticatedRequest } from '../types/authReq.type';
import { ListEmployeesDto } from '../auth/dto/list-employe.dto';
import { CreateEmployeeDto } from '../auth/dto/create-employe.dto';
import { sendResponse } from '../utils/response';
import { StatusCodes } from 'http-status-codes';
import { ChangeCredentialsDto } from './dto/change-credentials.dto';
import { SkipThrottle } from '@nestjs/throttler';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @SkipThrottle()
  @Get('me')
  @ApiOperation({ summary: 'Get current user profile' })
  @ApiResponse({
    status: 200,
    schema: {
      example: {
        success: true,
        message: 'Operation successful',
        data: {
          idUtilisateur: 'cmxx123...',
          email: 'john@example.com',
          role: 'CLIENT',
        },
      },
    },
  })
  async getMe(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const data = await this.usersService.getProfile(req.user.sub);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @SkipThrottle()
  @Patch('me')
  @ApiOperation({ summary: 'Update current profile' })
  async updateMe(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateProfileDto,
    @Res() res: Response,
  ) {
    const data = await this.usersService.updateProfile(req.user.sub, dto);
    return sendResponse(res, StatusCodes.OK, true, data, 'Profile updated');
  }

  @SkipThrottle()
  @Get('me/favoris')
  @ApiOperation({ summary: 'Get my favorite products' })
  async getFavorites(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const data = await this.usersService.getFavoriteProducts(req.user.sub);

    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @SkipThrottle()
  @Post('me/favoris/:productId')
  @ApiOperation({ summary: 'Add product to favorites' })
  async addFavorite(
    @Req() req: AuthenticatedRequest,
    @Param('productId') productId: string,
    @Res() res: Response,
  ) {
    const data = await this.usersService.addFavoriteProduct(
      req.user.sub,
      productId,
    );

    return sendResponse(
      res,
      StatusCodes.OK,
      true,
      data,
      'Product added to favorites',
    );
  }

  @SkipThrottle()
  @Delete('me/favoris/:productId')
  @ApiOperation({ summary: 'Remove product from favorites' })
  async removeFavorite(
    @Req() req: AuthenticatedRequest,
    @Param('productId') productId: string,
    @Res() res: Response,
  ) {
    const data = await this.usersService.removeFavoriteProduct(
      req.user.sub,
      productId,
    );

    return sendResponse(
      res,
      StatusCodes.OK,
      true,
      data,
      'Product removed from favorites',
    );
  }

  @SkipThrottle()
  @Get()
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({ summary: 'List all manageable users (GERANT)' })
  async listUsers(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const data = await this.usersService.listManageableUsers(req.user.sub);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @SkipThrottle()
  @Get('clients')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({ summary: 'List clients (GERANT)' })
  async listClients(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const data = await this.usersService.listClients(req.user.sub);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @SkipThrottle()
  @Get('employees')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({ summary: 'List employees (GERANT)' })
  async listEmployees(
    @Req() req: AuthenticatedRequest,
    @Query() query: ListEmployeesDto,
    @Res() res: Response,
  ) {
    const data = await this.usersService.listEmployees(req.user.sub, query);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @SkipThrottle()
  @Post('employees')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({ summary: 'Create employee (GERANT)' })
  async createEmployee(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateEmployeeDto,
    @Res() res: Response,
  ) {
    const data = await this.usersService.createEmployeeByGerant(
      req.user.sub,
      dto,
    );
    return sendResponse(
      res,
      StatusCodes.CREATED,
      true,
      data,
      'Employee created',
    );
  }

  @SkipThrottle()
  @Get(':id')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({ summary: 'Get user by id (GERANT)' })
  async getUser(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.usersService.getManagedUserById(req.user.sub, id);
    return sendResponse(res, StatusCodes.OK, true, data);
  }

  @SkipThrottle()
  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({ summary: 'Update user by id (GERANT)' })
  async updateUser(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: ManageUserDto,
    @Res() res: Response,
  ) {
    const data = await this.usersService.updateUserByGerant(
      req.user.sub,
      id,
      dto,
    );
    return sendResponse(res, StatusCodes.OK, true, data, 'User updated');
  }

  @SkipThrottle()
  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  @ApiOperation({ summary: 'Delete user by id (GERANT)' })
  async deleteUser(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.usersService.deleteUserByGerant(req.user.sub, id);
    return sendResponse(res, StatusCodes.OK, true, data, 'User deleted');
  }

  @SkipThrottle()
  @Patch('me/credentials')
  @ApiOperation({ summary: 'Update username and/or password' })
  @ApiResponse({
    status: 200,
    schema: {
      example: {
        success: true,
        message: 'Credentials updated successfully',
        data: {
          username: 'newUsername',
        },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request (missing current password, etc.)',
  })
  @ApiResponse({
    status: 403,
    description: 'Current password is incorrect',
  })
  @ApiResponse({
    status: 409,
    description: 'Username already taken',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        username: {
          type: 'string',
          example: 'newUsername123',
        },
        currentPassword: {
          type: 'string',
          example: 'oldPassword123',
        },
        newPassword: {
          type: 'string',
          example: 'newPassword123',
        },
      },
      example: {
        username: 'newUsername123',
        currentPassword: 'oldPassword123',
        newPassword: 'newPassword123',
      },
    },
  })
  async changeCredentials(
    @Req() req: AuthenticatedRequest,
    @Body() dto: ChangeCredentialsDto,
    @Res() res: Response,
  ) {
    const data = await this.usersService.changeCredentials(req.user.sub, dto);

    return sendResponse(
      res,
      StatusCodes.OK,
      true,
      data,
      'Credentials updated successfully',
    );
  }
}
