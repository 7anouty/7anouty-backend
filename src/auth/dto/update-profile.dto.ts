import { Composants, PreferenceAlimentaire } from '@prisma/client';
import { IsString, IsOptional, IsArray, IsEnum } from 'class-validator';

export class UpdateProfileDto {
  @IsString()
  @IsOptional()
  prenom?: string;

  @IsString()
  @IsOptional()
  nom?: string;

  @IsString()
  @IsOptional()
  numTelephone?: string;

  @IsArray()
  @IsEnum(Composants, { each: true })
  @IsOptional()
  allergies?: Composants[];

  @IsArray()
  @IsEnum(PreferenceAlimentaire, { each: true })
  @IsOptional()
  preferencesAlimentaires?: PreferenceAlimentaire[];
}
