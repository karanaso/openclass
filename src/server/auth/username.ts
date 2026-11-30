import { z } from "zod";

export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 32;
export const USERNAME_PATTERN = /^[A-Za-z0-9_-]+$/;

export const usernameSchema = z
  .string()
  .trim()
  .min(USERNAME_MIN_LENGTH, "Username must be at least 3 characters")
  .max(USERNAME_MAX_LENGTH, "Username must be 32 characters or fewer")
  .regex(USERNAME_PATTERN, "Username may contain letters, digits, underscores, and hyphens only");

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must be 128 characters or fewer");

export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase();
}
