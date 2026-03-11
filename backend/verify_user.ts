import { db } from "./src/db";
import { user } from "./src/db/users.schema";
import { eq } from "drizzle-orm";

async function verifyUser() {
    try {
        const email = "user@example.com";
        const res = await db.update(user).set({ emailVerified: true }).where(eq(user.email, email)).returning();
        if (res.length > 0) {
            console.log(`Verified ${email}`);
        } else {
            console.log(`User ${email} not found.`);
        }
    } catch (e) {
        console.error("Verification failed:", e);
    }
    process.exit();
}

verifyUser();
