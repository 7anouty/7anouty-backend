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
  UseGuards,
} from '@nestjs/common';
import { RoleUtilisateur } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UpdateProfileDto } from '../auth/dto/update-profile.dto';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { ManageUserDto } from './dto/manage-user.dto';
import { UsersService } from './users.service';
import type { Request } from 'express';
import { ListEmployeesDto } from '../auth/dto/list-employe.dto';
import { CreateEmployeeDto } from '../auth/dto/create-employe.dto';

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
  async getMe(@Req() req: AuthenticatedRequest) {
    return this.usersService.getProfile(req.user.sub);
  }

  @Patch('me')
  async updateMe(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.usersService.updateProfile(req.user.sub, dto);
  }

  @Get()
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async listUsers(@Req() req: AuthenticatedRequest) {
    return this.usersService.listManageableUsers(req.user.sub);
  }

  @Get('clients')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async listClients(@Req() req: AuthenticatedRequest) {
    return this.usersService.listClients(req.user.sub);
  }

  @Get('employees')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async listEmployees(
    @Req() req: AuthenticatedRequest,
    @Query() query: ListEmployeesDto,
  ) {
    return this.usersService.listEmployees(req.user.sub, query);
  }

  @Post('employees')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async createEmployee(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateEmployeeDto,
  ) {
    return this.usersService.createEmployeeByGerant(req.user.sub, dto);
  }

  @Get(':id')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async getUser(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.usersService.getManagedUserById(req.user.sub, id);
  }

  @Patch(':id')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async updateUser(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: ManageUserDto,
  ) {
    return this.usersService.updateUserByGerant(req.user.sub, id, dto);
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(RoleUtilisateur.GERANT)
  async deleteUser(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.usersService.deleteUserByGerant(req.user.sub, id);
  }
}
