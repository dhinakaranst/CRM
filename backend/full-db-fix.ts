import { db } from './src/db';
import { sql } from 'drizzle-orm';

async function fix() {
    try {
        console.log('Fixing MEMBER table...');
        await (db as any).execute(sql`ALTER TABLE member ADD COLUMN IF NOT EXISTS custom_permissions JSONB DEFAULT '{}'::JSONB;`);
        await (db as any).execute(sql`ALTER TABLE member ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT NOW();`);

        console.log('Fixing USER table...');
        await (db as any).execute(sql`ALTER TABLE "user" ADD COLUMN IF NOT EXISTS is_onboarded BOOLEAN DEFAULT FALSE;`);

        console.log('Fixing SESSION table...');
        await (db as any).execute(sql`ALTER TABLE session ADD COLUMN IF NOT EXISTS active_organization_id UUID;`);

        console.log('Fixing ACCOUNT table...');
        await (db as any).execute(sql`ALTER TABLE account ADD COLUMN IF NOT EXISTS pwd TEXT;`);
        await (db as any).execute(sql`ALTER TABLE account ADD COLUMN IF NOT EXISTS password TEXT;`);

        console.log('Database schema fix completed successfully!');
        process.exit(0);
    } catch (err) {
        console.error('Failed to fix database:', err);
        process.exit(1);
    }
}

fix();
