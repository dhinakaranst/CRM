import postgres from 'postgres';
const connectionString = 'postgresql://postgres:dhina%40admin@localhost:5432/mydb';
const sql = postgres(connectionString);
const res = await sql`
    SELECT table_name, column_name 
    FROM information_schema.columns 
    WHERE table_name IN ('session', 'user', 'member')
    ORDER BY table_name, column_name
`;
for (const r of res) {
    console.log(`${r.table_name}.${r.column_name}`);
}
await sql.end();
process.exit();
