import { OffrePanier } from '@prisma/client';

export function toOffrePanierResponse(item: OffrePanier & { offre: any }) {
  return {
    idOffre: item.idOffre,
    idPanier: item.idPanier,
    qte: item.qteOffre,
    prixTotal: item.prixTotalOffre,
    offre: {
      idOffre: item.offre.idOffre,
      titre: item.offre.titreOffre,
      image: item.offre.offreImg,
      prixPromo: item.offre.prixPromo,
    },
  };
}