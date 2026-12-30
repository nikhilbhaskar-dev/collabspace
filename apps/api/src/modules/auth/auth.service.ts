import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "../../config/prisma.js";
import { httpError, isUniqueViolation } from "../../lib/errors.js";
import type { RegisterInput, LoginInput } from "./auth.validation.js";

const SESSION_DURATION = 7 * 24 * 60 * 60 * 1000;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

const publicUser = {
  id: true,
  name: true,
  email: true,
  avatarUrl: true,
  createdAt: true,
} as const;

// Compared against when the email is unknown, so that both cases take
// the same time and login cannot be used to discover registered emails.
const DUMMY_HASH = bcrypt.hashSync(randomBytes(16).toString("hex"), 12);

async function hashPassword(password: string) {
  // bcrypt silently ignores everything after 72 bytes.
  if (Buffer.byteLength(password, "utf8") > 72) {
    throw httpError("Password is too long", 400);
  }

  return bcrypt.hash(password, 12);
}

export async function registerUser(input: RegisterInput) {
  const existingUser = await prisma.user.findUnique({
    where: { email: input.email },
  });

  if (existingUser) {
    throw httpError("Email already registered", 409);
  }

  const passwordHash = await hashPassword(input.password);

  try {
    const user = await prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
      },
      select: publicUser,
    });

    return user;
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw httpError("Email already registered", 409);
    }

    throw error;
  }
}

export async function loginUser(input: LoginInput) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
  });

  const passwordMatches = await bcrypt.compare(
    input.password,
    user?.passwordHash ?? DUMMY_HASH
  );

  if (!user || !passwordMatches) {
    throw httpError("Invalid email or password", 401);
  }

  // Tidy up this user's expired sessions.
  await prisma.session.deleteMany({
    where: { userId: user.id, expiresAt: { lte: new Date() } },
  });

  const session = await createSessionForUser(user.id);

  return {
    ...session,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      avatarUrl: user.avatarUrl,
      createdAt: user.createdAt,
    },
  };
}

export async function createSessionForUser(userId: string) {
  const rawToken = randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_DURATION);

  await prisma.session.create({
    data: {
      userId,
      tokenHash,
      expiresAt,
    },
  });

  return { token: rawToken, expiresAt };
}

export async function getSessionUser(token: string) {
  return prisma.session.findFirst({
    where: {
      tokenHash: hashToken(token),
      expiresAt: { gt: new Date() },
    },
    select: {
      user: {
        select: publicUser,
      },
    },
  });
}

export async function revokeSession(token: string) {
  await prisma.session.deleteMany({
    where: {
      tokenHash: hashToken(token),
    },
  });
}

export async function updateProfile(userId: string, input: { name: string }) {
  return prisma.user.update({
    where: { id: userId },
    data: { name: input.name },
    select: publicUser,
  });
}

export async function changePassword(
  userId: string,
  currentToken: string,
  input: { currentPassword: string; newPassword: string }
) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });

  if (!(await bcrypt.compare(input.currentPassword, user.passwordHash))) {
    throw httpError("Current password is incorrect", 400);
  }

  const passwordHash = await hashPassword(input.newPassword);

  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
    // Sign out every other device.
    prisma.session.deleteMany({
      where: { userId, tokenHash: { not: hashToken(currentToken) } },
    }),
  ]);
}
