import { UserResponseDto } from '../dto/user-response.dto';

export function toUserResponse(user: {
  idUtilisateur: string;
  prenom: string;
  nom: string;
  email: string;
  numTelephone: string;
  username: string;
  role: any;
  createdAt: Date;
  updatedAt: Date;
  emailVerified: boolean;
  client?: {
    idClient: string;
    preferencesAlimentaires: any[];
    allergies: any[];
    vectorEmbeddingsC: number[];
    solde: number;
    points: number;
    favoris?: {
      idProduit: string;
      nomProduit: string;
      imageUrl?: string | null;
    }[];
    _count?: {
      produitsPreferences?: number;
    };
  } | null;
  gerant?: {
    idGerant: string;
  } | null;
  employe?: {
    idEmploye: string;
    idGerant: string;
    poste: any;
  } | null;
}): UserResponseDto {
  return {
    idUtilisateur: user.idUtilisateur,
    prenom: user.prenom,
    nom: user.nom,
    email: user.email,
    numTelephone: user.numTelephone,
    username: user.username,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    emailVerified: user.emailVerified,
    client: user.client
      ? {
          ...user.client,
          hasPreferencesAlimentaires:
            (user.client.preferencesAlimentaires ?? []).length > 0,
          hasAllergies: (user.client.allergies ?? []).length > 0,
          hasProduitsPreferences:
            (user.client._count?.produitsPreferences ?? 0) > 0,
        }
      : null,
    gerant: user.gerant ?? null,
    employe: user.employe ?? null,
  };
}
