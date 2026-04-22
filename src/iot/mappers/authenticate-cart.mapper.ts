import type { Panier, Utilisateur } from '@prisma/client';

export const toAuthenticateCartJwtPayload = (
  user: Utilisateur & { client: { idClient: string } },
  panier: Panier,
  cartDeviceId: string,
) => ({
  sub: user.idUtilisateur,
  email: user.email,
  role: user.role,
  clientId: user.client.idClient,
  panierId: panier.idPanier,
  cartDeviceId,
});

export const toAuthenticateCartResponse = (
  user: Utilisateur & { client: { idClient: string; allergies?: string[] } },
  panier: Panier,
  token: string,
) => ({
  userId: user.idUtilisateur,
  clientId: user.client.idClient,
  panierId: panier.idPanier,
  customerName: `${user.prenom} ${user.nom}`,
  allergies: user.client.allergies || [],
  token,
});