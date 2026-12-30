import { ipKeyGenerator, rateLimit } from "express-rate-limit";

const message = {
  success: false,
  message: "Too many attempts. Please wait a few minutes and try again.",
};

// Only failed logins count, keyed per IP + email so that one user
// mistyping a password does not lock out others behind the same proxy.
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) =>
    `${ipKeyGenerator(req.ip ?? "")}:${String(req.body?.email ?? "")}`,
  message,
});

export const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 50,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message,
});
