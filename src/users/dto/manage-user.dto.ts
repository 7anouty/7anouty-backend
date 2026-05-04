import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  Composants,
  Poste,
  PreferenceAlimentaire,
  RoleUtilisateur,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsEmail,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  MinLength,
} from 'class-validator';

export class ManageUserDto {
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

  @ApiPropertyOptional({ example: 'johnDoe@example.com' })
  @IsEmail()
  @IsOptional()
  email?: string;

  @ApiPropertyOptional({ example: 'JohnDoeee' })
  @IsString()
  @MinLength(3)
  @IsOptional()
  username?: string;

  @ApiPropertyOptional({ example: 'EMPLOYE' })
  @IsEnum(RoleUtilisateur)
  @IsOptional()
  role?: RoleUtilisateur;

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

  @ApiPropertyOptional({ example: 'CAISSIER' })
  @IsEnum(Poste)
  @IsOptional()
  poste?: Poste;

  @ApiPropertyOptional({ example: 1000 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  solde?: number;

  @ApiPropertyOptional({ example: 200 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  points?: number;
}
