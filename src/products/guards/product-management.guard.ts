import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { RoleUtilisateur } from '@prisma/client';

type AuthenticatedRequest = {
  user?: {
    role?: RoleUtilisateur;
  };
};

@Injectable()
export class ProductManagementGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();
    const user = request.user;

    return user?.role === RoleUtilisateur.GERANT;
  }
}
