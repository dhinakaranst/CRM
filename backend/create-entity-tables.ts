import { db } from './src/db';
import { sql } from 'drizzle-orm';

async function fix() {
    try {
        console.log('Creating ENUMS...');
        try { await (db as any).execute(sql`CREATE TYPE attribute_type AS ENUM ('text', 'date', 'dropdown', 'multiselect');`); } catch (e) { }

        console.log('Creating CUSTOM_ATTRIBUTE table...');
        await (db as any).execute(sql`
        CREATE TABLE IF NOT EXISTS custom_attribute (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            name TEXT NOT NULL,
            type attribute_type NOT NULL DEFAULT 'text',
            is_optional TEXT NOT NULL DEFAULT 'false',
            options JSONB,
            organization_id UUID NOT NULL,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
        );
    `);

        console.log('Creating CUSTOMER table...');
        await (db as any).execute(sql`
        CREATE TABLE IF NOT EXISTS customer (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            name TEXT NOT NULL,
            phone TEXT,
            email TEXT,
            custom_attributes JSONB DEFAULT '{}'::jsonb NOT NULL,
            "group" TEXT,
            reminder TEXT,
            reminder_date_time TEXT,
            organization_id UUID NOT NULL,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
            updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
        );
    `);

        console.log('Creating TAG table...');
        await (db as any).execute(sql`
        CREATE TABLE IF NOT EXISTS tag (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            name TEXT NOT NULL,
            organization_id UUID NOT NULL,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
            updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
        );
    `);

        console.log('Creating CUSTOMER_TAG table...');
        await (db as any).execute(sql`
        CREATE TABLE IF NOT EXISTS customer_tag (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            customer_id UUID NOT NULL,
            tag_id UUID NOT NULL,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
        );
    `);

        console.log('Missing tables created successfully!');

        console.log('Creating CUSTOMER_ASSIGNMENT table...');
        await (db as any).execute(sql`
        CREATE TABLE IF NOT EXISTS customer_assignment (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            customer_id UUID NOT NULL,
            member_id UUID NOT NULL,
            assigned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
        );
    `);
        process.exit(0);
    } catch (err) {
        console.error('Failed to create tables:', err);
        process.exit(1);
    }
}

fix();
