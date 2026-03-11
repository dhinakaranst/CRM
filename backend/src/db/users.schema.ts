import {
    boolean,
    foreignKey,
    jsonb,
    pgTable,
    text,
    timestamp,
    uuid,
} from 'drizzle-orm/pg-core'

import { organization } from './org.schema'

export const user = pgTable('user', {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name'),
    phone: text('phone'),
    email: text('email').notNull().unique(),
    emailVerified: boolean('email_verified').notNull(),
    image: text('image'),
    isOnboarded: boolean('is_onboarded').notNull().default(false),
    role: text('role'),
    stripeCustomerId: text('stripe_customer_id'),
    razorpayCustomerId: text('razorpay_customer_id'),
    banned: boolean('banned'),
    banReason: text('ban_reason'),
    banExpires: timestamp('ban_expires'),
    createdAt: timestamp('created_at')
        .$defaultFn(() => new Date())
        .notNull(),
    updatedAt: timestamp('updated_at')
        .$defaultFn(() => new Date())
        .notNull(),
}).enableRLS()

export const entity = pgTable(
    'entity',
    {
        id: uuid('id').primaryKey().defaultRandom(),
        userId: uuid('user_id').notNull(),
        companyName: text('company_name').notNull(),
        companySize: text('company_size').notNull(),
        industryType: text('industry_type').notNull(),
        companyUrl: text('company_url').notNull(),
        gstNumber: text('gst_number'),
        isActive: boolean('is_active').notNull().default(true),
        createdAt: timestamp('created_at')
            .$defaultFn(() => new Date())
            .notNull(),
        updatedAt: timestamp('updated_at')
            .$defaultFn(() => new Date())
            .notNull(),
    },
    (table) => [
        foreignKey({
            name: 'fk_entity_user_id',
            columns: [table.userId],
            foreignColumns: [user.id],
        }).onDelete('cascade'),
    ]
).enableRLS()

export const session = pgTable(
    'session',
    {
        id: uuid('id').primaryKey().defaultRandom(),
        expiresAt: timestamp('expires_at').notNull(),
        token: text('token').notNull().unique(),
        createdAt: timestamp('created_at').notNull(),
        updatedAt: timestamp('updated_at').notNull(),
        ipAddress: text('ip_address'),
        userAgent: text('user_agent'),
        userId: uuid('user_id').notNull(),
        activeOrganizationId: uuid('active_organization_id'),
        activeTeamId: uuid('active_team_id'),
        impersonatedBy: text('impersonated_by'),
    },
    (table) => [
        foreignKey({
            name: 'fk_session_user_id',
            columns: [table.userId],
            foreignColumns: [user.id],
        }).onDelete('cascade'),
    ]
).enableRLS()

export const account = pgTable(
    'account',
    {
        id: uuid('id').primaryKey().defaultRandom(),
        accountId: text('account_id').notNull(),
        providerId: text('provider_id').notNull(),
        userId: uuid('user_id').notNull(),
        accessToken: text('access_token'),
        refreshToken: text('refresh_token'),
        idToken: text('id_token'),
        accessTokenExpiresAt: timestamp('access_token_expires_at'),
        refreshTokenExpiresAt: timestamp('refresh_token_expires_at'),
        scope: text('scope'),
        pwd: text('pwd'),
        password: text('password'),
        createdAt: timestamp('created_at').notNull(),
        updatedAt: timestamp('updated_at').notNull(),
    },
    (table) => [
        foreignKey({
            name: 'fk_account_user_id',
            columns: [table.userId],
            foreignColumns: [user.id],
        }).onDelete('cascade'),
    ]
).enableRLS()

export const verification = pgTable('verification', {
    id: uuid('id').primaryKey().defaultRandom(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at').notNull(),
    createdAt: timestamp('created_at').$defaultFn(() => new Date()),
    updatedAt: timestamp('updated_at').$defaultFn(() => new Date()),
}).enableRLS()

export type User = typeof user.$inferSelect
export type Session = typeof session.$inferSelect
export type Account = typeof account.$inferSelect
export type Verification = typeof verification.$inferSelect
export type UserInsert = typeof user.$inferInsert
export type SessionInsert = typeof session.$inferInsert
export type AccountInsert = typeof account.$inferInsert

export const userPreference = pgTable(
    'user_preference',
    {
        id: uuid('id').primaryKey().defaultRandom(),
        userId: uuid('user_id').notNull(),
        organizationId: uuid('organization_id').notNull(),
        preferenceKey: text('preference_key').notNull(),
        preferenceValue: jsonb('preference_value').notNull(),
        createdAt: timestamp('created_at')
            .$defaultFn(() => new Date())
            .notNull(),
        updatedAt: timestamp('updated_at')
            .$defaultFn(() => new Date())
            .notNull(),
    },
    (table) => [
        foreignKey({
            name: 'fk_user_preference_user_id',
            columns: [table.userId],
            foreignColumns: [user.id],
        }).onDelete('cascade'),
    ]
).enableRLS()

export type VerificationInsert = typeof verification.$inferInsert
export type Entity = typeof entity.$inferSelect
export type UserPreference = typeof userPreference.$inferSelect
export type UserPreferenceInsert = typeof userPreference.$inferInsert
