import { db } from "./src/db";
import { user } from "./src/db/users.schema";
import { member, organization } from "./src/db/org.schema";

async function checkDb() {
    try {
        const usersCount = (await db.select().from(user)).length;
        const orgsCount = (await db.select().from(organization)).length;
        const membersCount = (await db.select().from(member)).length;

        console.log({ usersCount, orgsCount, membersCount });
    } catch (e) {
        console.error("Database check failed:", e);
    }
    process.exit();
}

checkDb();
