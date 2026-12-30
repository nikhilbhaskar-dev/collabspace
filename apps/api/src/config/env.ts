import dotenv from "dotenv";

dotenv.config();

const port = Number(process.env.PORT ?? 3000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("Invalid PORT configuration");
}

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is not configured");
}

const clientOrigins = (process.env.CLIENT_ORIGIN ?? "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

const sameSite = (process.env.COOKIE_SAMESITE ?? "lax").toLowerCase();

if (sameSite !== "lax" && sameSite !== "strict" && sameSite !== "none") {
  throw new Error("COOKIE_SAMESITE must be lax, strict or none");
}

const nodeEnv = process.env.NODE_ENV ?? "development";

export const env = {
  NODE_ENV: nodeEnv,
  IS_PRODUCTION: nodeEnv === "production",
  PORT: port,
  CLIENT_ORIGINS: clientOrigins,
  COOKIE_SAMESITE: sameSite as "lax" | "strict" | "none",
  DATABASE_URL: databaseUrl,
} as const;
