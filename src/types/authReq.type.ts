export type AuthenticatedRequest = Request & {
  user: { sub: string; role: string };
};
