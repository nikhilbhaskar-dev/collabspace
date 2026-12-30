export function httpError(message: string, statusCode: number) {
  return Object.assign(new Error(message), { statusCode });
}

export function errorCode(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null && "code" in error) {
    return String(error.code);
  }
  return undefined;
}

export function isUniqueViolation(error: unknown) {
  return errorCode(error) === "P2002";
}
