import postgres from 'postgres';
const connectionString = 'postgresql://postgres:dhina%40admin@localhost:5432/mydb';
const sql = postgres(connectionString);

async function run() {
    try {
        console.log("Adding active_team_id column to session table...");
        await sql`ALTER TABLE "session" ADD COLUMN IF NOT EXISTS "active_team_id" UUID;`;
        console.log("Column added successfully or already exists.");
        
        console.log("Verifying columns again...");
        const res = await sql`
            SELECT column_name 
            FROM information_schema.columns 
            WHERE table_name = 'session'
        `;
        console.log("Current columns:", res.map(c => c.column_name).join(", "));
        
    } catch (e) {
        console.error("Migration failed:", e);
    } finally {
        await sql.end();
        process.exit();
    }
}
run();
