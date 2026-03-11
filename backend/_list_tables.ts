import { db } from './src/db';
import { sql } from 'drizzle-orm';

async function check() {
    try {
        const tables: any = await db.execute(sql`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'`);
        for (const t of tables) {
            console.log(`- ${t.table_name}`);
        }
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}
check();
