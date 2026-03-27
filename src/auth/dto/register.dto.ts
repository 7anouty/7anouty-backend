import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Composants, PreferenceAlimentaire } from '@prisma/client';
import {
  IsEmail,
  IsString,
  MinLength,
  IsOptional,
  Matches,
  IsArray,
  IsEnum,
} from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'john@example.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'johnDoe' })
  @IsString()
  @MinLength(3)
  username!: string;

  @ApiProperty({ example: 'P@ssw0rd1' })
  @IsString()
  @MinLength(8)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
    message: 'Password must contain uppercase, lowercase, and number',
  })
  password!: string;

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
    isArray: true,
    enum: Composants,
    example: ['EAU'],
  })
  @IsArray()
  @IsEnum(Composants, { each: true })
  @IsOptional()
  allergies?: Composants[];

  @ApiPropertyOptional({
    isArray: true,
    enum: PreferenceAlimentaire,
    example: ['BIO', 'SANS_GLUTEN'],
  })
  @IsArray()
  @IsEnum(PreferenceAlimentaire, { each: true })
  @IsOptional()
  preferencesAlimentaires?: PreferenceAlimentaire[];
}
