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
  HttpStatus,
} from '@nestjs/common';
import { RoleUtilisateur } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UpdateProfileDto } from '../auth/dto/update-profile.dto';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { ManageUserDto } from './dto/manage-user.dto';
import { UsersService } from './users.service';
import type { Request, Response } from 'express';
import { ListEmployeesDto } from '../auth/dto/list-employe.dto';
import { CreateEmployeeDto } from '../auth/dto/create-employe.dto';
import { sendResponse } from '../utils/response';

type AuthenticatedRequest = Request & {
  user: {
    sub: string;
    email: string;
    role: string;
  };
};

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  async getMe(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const data = await this.usersService.getProfile(req.user.sub);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @Patch('me')
  async updateMe(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateProfileDto,
    @Res() res: Response,
  ) {
    const data = await this.usersService.updateProfile(req.user.sub, dto);
    return sendResponse(res, HttpStatus.OK, true, data, 'Profile updated');
  }

  @Get()
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async listUsers(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const data = await this.usersService.listManageableUsers(req.user.sub);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @Get('clients')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async listClients(@Req() req: AuthenticatedRequest, @Res() res: Response) {
    const data = await this.usersService.listClients(req.user.sub);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @Get('employees')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async listEmployees(
    @Req() req: AuthenticatedRequest,
    @Query() query: ListEmployeesDto,
    @Res() res: Response,
  ) {
    const data = await this.usersService.listEmployees(req.user.sub, query);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @Post('employees')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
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
      HttpStatus.CREATED,
      true,
      data,
      'Employee created',
    );
  }

  @Get(':id')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async getUser(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.usersService.getManagedUserById(req.user.sub, id);
    return sendResponse(res, HttpStatus.OK, true, data);
  }

  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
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
    return sendResponse(res, HttpStatus.OK, true, data, 'User updated');
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async deleteUser(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const data = await this.usersService.deleteUserByGerant(req.user.sub, id);
    return sendResponse(res, HttpStatus.OK, true, data, 'User deleted');
  }
}
