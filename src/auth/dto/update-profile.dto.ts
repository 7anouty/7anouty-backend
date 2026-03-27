import { ApiPropertyOptional } from '@nestjs/swagger';
import { Composants, PreferenceAlimentaire } from '@prisma/client';
import { IsString, IsOptional, IsArray, IsEnum } from 'class-validator';

export class UpdateProfileDto {
  @ApiPropertyOptional({ example: 'John' })
  @IsString()
  @IsOptional()
  prenom?: string;

  @ApiPropertyOptional({ example: 'Doe' })
  @IsString()
  @IsOptional()
  nom?: string;

  @ApiPropertyOptional({ example: '0550123456' })
  @IsString()
  @IsOptional()
  numTelephone?: string;

  @ApiPropertyOptional({
    example: ['EAU'],
  })
  @IsArray()
  @IsEnum(Composants, { each: true })
  @IsOptional()
  allergies?: Composants[];

  @ApiPropertyOptional({
    example: ['BIO'],
  })
  @IsArray()
  @IsEnum(PreferenceAlimentaire, { each: true })
  @IsOptional()
  preferencesAlimentaires?: PreferenceAlimentaire[];
}
