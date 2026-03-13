import { Prisma, Poste, RoleUtilisateur } from '@prisma/client';
import { CreateEmployeeDto } from '../../auth/dto/create-employe.dto';

export function toCreateEmployeeData(
  dto: CreateEmployeeDto,
  gerantId: string,
  hashedPassword: string,
): Prisma.UtilisateurCreateInput {
  return {
    prenom: dto.prenom,
    nom: dto.nom,
    email: dto.email,
    username: dto.username,
    numTelephone: dto.numTelephone ?? '',
    password: hashedPassword,
    role: RoleUtilisateur.EMPLOYE,
    emailVerified: true,
    employe: {
      create: {
        idGerant: gerantId,
        poste: dto.poste ?? Poste.CAISSIER,
      },
    },
  };
}
