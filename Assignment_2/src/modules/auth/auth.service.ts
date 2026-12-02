import config from "../../config/configEnv";
import { pool } from "../../config/db";
import { AppError } from "../../utils/AppError";
import { passwordHelpers } from "../../utils/passwordHelpers";
import type { IUser } from "./auth.interface";
import jwt, { type SignOptions } from "jsonwebtoken";
const options: SignOptions = {
  expiresIn: "7d",
};

const ALLOWED_ROLES = ["attendee", "organizer"] as const;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const signupUserIntroDB = async (payload: IUser) => {
  const { name, email, password, role } = payload ?? ({} as IUser);

  // Validation
  if (typeof name !== "string" || name.trim() === "") {
    throw new AppError(400, "name is required");
  }
  if (typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
    throw new AppError(400, "A valid email is required");
  }
  if (typeof password !== "string" || password.length < 6) {
    throw new AppError(400, "password must be at least 6 characters");
  }
  if (role !== undefined && !ALLOWED_ROLES.includes(role as any)) {
    throw new AppError(400, "role must be either attendee or organizer");
  }

  // Exting user search
  const user = await pool.query(
    `SELECT id, name, email, password, role FROM users WHERE email = $1`,
    [email.trim().toLowerCase()],
  );

  if (user?.rows[0]?.email === email) {
    throw new AppError(401, "User already Exit!!");
  }
  // Password Hash
  const hashedPassword = await passwordHelpers.hashPassword(password);

  const result = await pool.query(
    `INSERT INTO users (name, email, password, role)
       VALUES ($1, $2, $3, COALESCE($4::text, 'attendee'))
       RETURNING id, name, email, role, created_at, updated_at`,
    [name.trim(), email.trim().toLowerCase(), hashedPassword, role ?? null],
  );
  return result.rows[0];
};

const loginUserIntroDB = async (payload: {
  email: string;
  password: string;
}) => {
  const { email, password } = payload ?? ({} as typeof payload);

  // Validation
  if (typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
    throw new AppError(400, "email is required");
  }
  if (typeof password !== "string" || password === "") {
    throw new AppError(400, "password is required");
  }

  const result = await pool.query(
    `SELECT id, name, email, password, role FROM users WHERE email = $1`,
    [email.trim().toLowerCase()],
  );

  if (result.rowCount === 0) {
    throw new AppError(401, "Invalid email or password");
  }

  const dbUser = result.rows[0];

  const isMatch = await passwordHelpers.compareHash(password, dbUser.password);
  if (!isMatch) {
    throw new AppError(401, "Invalid email or password");
  }

  const token = jwt.sign(
    { id: dbUser.id, role: dbUser.role },
    config.jwt_secret as string,
    { expiresIn: config.jwt_expires_in } as SignOptions,
  );

  const user = {
    id: dbUser.id,
    name: dbUser.name,
    email: dbUser.email,
    role: dbUser.role,
  };

  return { token, user };
};

export const authService = {
  signupUserIntroDB,
  loginUserIntroDB,
};
