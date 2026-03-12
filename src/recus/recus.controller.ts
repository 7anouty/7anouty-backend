import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { RecusService } from './recus.service';
import { CreateRecuDto } from './dto/create-recu.dto';
import { UpdateRecuDto } from './dto/update-recu.dto';

@Controller('recus')
export class RecusController {
  constructor(private readonly recusService: RecusService) {}

  @Post()
  async create(@Body() dto: CreateRecuDto) {
    return this.recusService.create(dto);
  }

  @Get()
  async findAll() {
    return this.recusService.findAll();
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.recusService.findOne(id);
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateRecuDto) {
    return this.recusService.update(id, dto);
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    return this.recusService.remove(id);
  }
}
