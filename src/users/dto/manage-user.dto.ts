import { Composants, Poste } from '@prisma/client';
import {
  IsArray,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

export class ManageUserDto {
  @IsString()
  @IsOptional()
  prenom?: string;

  @IsString()
  @IsOptional()
  nom?: string;

  @IsString()
  @IsOptional()
  numTelephone?: string;

  @IsEmail()
  @IsOptional()
  email?: string;

  @IsString()
  @MinLength(3)
  @IsOptional()
  username?: string;

  @IsArray()
  @IsEnum(Composants, { each: true })
  @IsOptional()
  allergies?: Composants[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  preferences?: string[];

  @IsEnum(Poste)
  @IsOptional()
  poste?: Poste;
}
