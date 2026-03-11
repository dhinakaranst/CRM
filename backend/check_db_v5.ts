import postgres from 'postgres';
const connectionString = 'postgresql://postgres:dhina%40admin@localhost:5432/mydb';
async function run() {
    try {
        const sql = postgres(connectionString);
        
        async function checkCol(table, col) {
            const res = await sql`SELECT column_name FROM information_schema.columns WHERE table_name = ${table} AND column_name = ${col}`;
            console.log(`Table ${table} has ${col}: ${res.length > 0}`);
        }

        await checkCol('session', 'active_team_id');
        await checkCol('session', 'active_organization_id');
        await checkCol('session', 'token');
        await checkCol('member', 'user_id');

        const users = await sql`SELECT email, id, email_verified FROM "user" WHERE email = 'dhinakarant104@gmail.com'`;
        console.log("User:", users.length > 0 ? users[0] : "Not Found");

        await sql.end();
        process.exit();
    } catch (e) {
        console.error("FAILED:", e);
        process.exit(1);
    }
}
run();
