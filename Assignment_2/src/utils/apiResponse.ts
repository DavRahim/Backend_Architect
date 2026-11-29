import type { Response } from "express";

export class ApiResponse<T> {
  public readonly success: boolean = true;
  public readonly message: string;
  public readonly data?: T;

  constructor(message: string, data: T) {
    this.message = message;
    this.data = data;
  }

  static send<T>(res: Response, statusCode: number, message: string, data?: T) {
    return res.status(statusCode).json(new ApiResponse(message, data));
  }
}
