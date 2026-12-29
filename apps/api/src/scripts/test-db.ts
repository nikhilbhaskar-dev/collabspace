
import { prisma } from "../config/prisma.js";

async function testDatabase() {
  try {
    await prisma.$connect();

    const result = await prisma.$queryRaw`
      SELECT current_database()
    `;

    console.log("Database connected successfully!");
    console.log(result);
  } catch (error) {
    console.error("Database connection failed:", error);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

testDatabase();
