import { Poste } from '@prisma/client';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';

export class CreateEmployeeDto {
  @ApiProperty({ example: 'Amina' })
  @IsString()
  prenom!: string;

  @ApiProperty({ example: 'Benali' })
  @IsString()
  nom!: string;

  @ApiProperty({ example: 'amina@7anouty.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'aminaBenali' })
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

  @ApiPropertyOptional({ example: '0550123456' })
  @IsString()
  @IsOptional()
  numTelephone?: string;

  @ApiProperty({ enum: Poste, example: 'CAISSIER' })
  @IsEnum(Poste)
  poste!: Poste;
}
