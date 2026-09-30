import * as dotenv from 'dotenv';
dotenv.config();

export const databaseConfig = {
  dialect: 'postgres' as const,
  host: process.env.DB_SERVER,
  port: Number(process.env.DB_PORT),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  databaseUrl: process.env.DATABASE_URL,
  dialectOptions: process.env.DB_SSL === 'true' ? { ssl: true } : undefined,
};
