import { Composants, Poste, PreferenceAlimentaire, RoleUtilisateur } from '@prisma/client';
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

  @IsEnum(RoleUtilisateur)
  @IsOptional()
  role?: RoleUtilisateur;

  @IsArray()
  @IsEnum(Composants, { each: true })
  @IsOptional()
  allergies?: Composants[];

  @IsArray()
  @IsEnum(PreferenceAlimentaire, { each: true })
  @IsOptional()
  preferencesAlimentaires?: PreferenceAlimentaire[];

  @IsEnum(Poste)
  @IsOptional()
  poste?: Poste;
}
