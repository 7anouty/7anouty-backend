import type { Response } from 'express';

export type ApiResponse<T> = {
  success: boolean;
  message: string;
  data: T;
};

export const sendResponse = <T>(
  res: Response,
  statusCode: number,
  success: boolean,
  data: T,
  message?: string,
) => {
  const payload: ApiResponse<T> = {
    success,
    message: message ?? (success ? 'Operation successful' : 'Operation failed'),
    data,
  };

  return res.status(statusCode).json(payload);
};
