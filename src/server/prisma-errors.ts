export function prismaErrorCode(error: unknown): string | null {
  if (!error || typeof error !== "object" || !("code" in error)) return null;
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" ? code : null;
}

export function isPrismaError(error: unknown, code: string): boolean {
  return prismaErrorCode(error) === code;
}
