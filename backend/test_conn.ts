import postgres from 'postgres';
const connectionString = 'postgresql://postgres:dhina%40admin@localhost:5432/mydb';
async function run() {
    try {
        const sql = postgres(connectionString);
        const res = await sql`SELECT 1 as result`;
        console.log("Postgres connected:", res);
        await sql.end();
    } catch (e) {
        console.error("Postgres connection failed:", e);
    }
}
run();
