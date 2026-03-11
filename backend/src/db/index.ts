import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as usersSchema from './users.schema';
import * as orgSchema from './org.schema';
import * as entitySchema from './entity.schema';

const connectionString = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/crm';

const client = postgres(connectionString);
export const db = drizzle(client, { schema: { ...usersSchema, ...orgSchema, ...entitySchema } });
