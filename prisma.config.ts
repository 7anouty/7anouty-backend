// Prisma 7 config. Force .env to override any shell-level DATABASE_URL.
import { config } from "dotenv";
import { defineConfig } from "prisma/config";

config({ path: ".env", override: true });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env["DATABASE_URL"],
  },
});
