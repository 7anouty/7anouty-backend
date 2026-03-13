import { IsEmail } from 'class-validator';

export class SendRecuEmailDto {
  @IsEmail()
  email!: string;
}
