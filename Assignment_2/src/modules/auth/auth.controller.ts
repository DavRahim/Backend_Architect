import type { NextFunction, Request, Response } from "express";
import { authService } from "./auth.service";
import { ApiResponse } from "../../utils/ApiResponse";

const singUp = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await authService.signupUserIntroDB(req.body);

    ApiResponse.send(res, 201, "User registered successfully", user);
  } catch (error) {
    next(error);
  }
};

const login = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await authService.loginUserIntroDB(req.body);

    ApiResponse.send(res, 200, "Login successful", result);
  } catch (error: any) {
    next(error);
  }
};

export const authController = {
  singUp,
  login,
};
