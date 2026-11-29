import type { NextFunction, Request, Response } from "express";
import type { Role } from "../utils/global.type";
import jwt from "jsonwebtoken";
import config from "../config/configEnv";
import { pool } from "../config/db";
import { AppError } from "../utils/AppError";

const authMiddleware = (...roles: Role[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      // Header
      const header = req.headers.authorization;
      if (!header) {
        throw new AppError(401, "Unauthorized");
      }
      const token = header.startsWith("Bearer ")
        ? header.slice(7).trim()
        : header.trim();
      if (!token) {
        throw new AppError(401, "Unauthorized");
      }

      // Decode user
      let decoded: string | jwt.JwtPayload;
      try {
        decoded = jwt.verify(token, config.jwt_secret as string);
      } catch {
        throw new AppError(401, "Invalid or expired token");
      }
      if (typeof decoded === "string" || typeof decoded.id !== "number") {
        throw new AppError(401, "Invalid token");
      }

      // User search from DB
      const result = await pool.query(
        `SELECT id, role FROM users WHERE id = $1`,
        [decoded.id],
      );

      if (result.rowCount === 0) {
        throw new AppError(401, "Unauthorized");
      }
      const dbUser = result.rows[0];

      //Role Check  = Roles = ["attendee", "organizer"] ;
      if (roles.length && !roles.includes(dbUser.role)) {
        throw new AppError(403, "Forbidden: you do not have permission");
      }

      // req.user set
      req.user = { id: dbUser.id, role: dbUser.role };
      next();
    } catch (error) {
      next(error);
    }
  };
};

export default authMiddleware;
