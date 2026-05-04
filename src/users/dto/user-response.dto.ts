import {
  Composants,
  Poste,
  PreferenceAlimentaire,
  RoleUtilisateur,
} from '@prisma/client';

export class UserClientResponseDto {
  idClient!: string;
  preferencesAlimentaires!: PreferenceAlimentaire[];
  allergies!: Composants[];
  vectorEmbeddingsC!: number[];
  hasPreferencesAlimentaires!: boolean;
  hasAllergies!: boolean;
  hasProduitsPreferences!: boolean;
  points!:number;
}

export class UserGerantResponseDto {
  idGerant!: string;
}

export class UserEmployeResponseDto {
  idEmploye!: string;
  idGerant!: string;
  poste!: Poste;
}

export class UserResponseDto {
  idUtilisateur!: string;
  prenom!: string;
  nom!: string;
  email!: string;
  numTelephone!: string;
  username!: string;
  role!: RoleUtilisateur;
  createdAt!: Date;
  updatedAt!: Date;
  emailVerified!: boolean;
  client?: UserClientResponseDto | null;
  gerant?: UserGerantResponseDto | null;
  employe?: UserEmployeResponseDto | null;
}
