import {
    boolean,
    decimal,
    foreignKey,
    jsonb,
    pgEnum,
    pgTable,
    text,
    timestamp,
    uuid,
} from 'drizzle-orm/pg-core'

// import { negotiatedPrice } from './payment.schema'
import { user } from './users.schema'

export const orgTypeEnum = pgEnum('org_type', ['platform', 'organization'])
export const subscriptionStatusEnum = pgEnum('subscription_status', ['active', 'expired', 'trial', 'pending'])

export const organization = pgTable(
    'organization',
    {
        id: uuid('id').primaryKey().defaultRandom(),
        name: text('name').notNull(),
        slug: text('slug').unique(),
        logo: text('logo'),
        metadata: text('metadata'),
        orgType: orgTypeEnum('org_type').default('organization'),
        totalCredits: decimal('total_credits', { precision: 10, scale: 2 })
            .notNull()
            .default('0.00'),
        creditsUsed: decimal('credits_used', { precision: 10, scale: 2 })
            .notNull()
            .default('0.00'),
        isActive: boolean('is_active').default(true),
        description: text('description'),
        limits: jsonb('limits').default({
            teamLimit: 10,
            employeeLimit: 20,
            customerLimit: 5000,
            aiCreditLimit: 1000,
        }),
        subscriptionValidity: timestamp('subscription_validity', { withTimezone: true }),
        subscriptionStatus: subscriptionStatusEnum('subscription_status'),
        createdAt: timestamp('created_at').notNull().defaultNow(),
        updatedAt: timestamp('updated_at').notNull().defaultNow(),
    },
    (table) => []
).enableRLS()

export const member = pgTable(
    'member',
    {
        id: uuid('id').primaryKey().defaultRandom(),
        organizationId: uuid('organization_id').notNull(),
        userId: uuid('user_id').notNull(),
        role: text('role').notNull().default('member'),
        employeeId: text('employee_id').unique(),
        customPermissions: jsonb('custom_permissions').$type<Record<string, string[]>>().default({}),
        createdAt: timestamp('created_at').notNull(),
        updatedAt: timestamp('updated_at').defaultNow().notNull(),
    },
    (table) => [
        foreignKey({
            name: 'fk_member_org_id',
            columns: [table.organizationId],
            foreignColumns: [organization.id],
        }).onDelete('cascade'),
        foreignKey({
            name: 'fk_member_user_id',
            columns: [table.userId],
            foreignColumns: [user.id],
        }).onDelete('cascade'),
    ]
).enableRLS()

export const invitation = pgTable(
    'invitation',
    {
        id: uuid('id').primaryKey().defaultRandom(),
        organizationId: uuid('organization_id').notNull(),
        email: text('email').notNull(),
        role: text('role'),
        teamId: uuid('team_id'),
        status: text('status').notNull(),
        expiresAt: timestamp('expires_at').notNull(),
        inviterId: uuid('inviter_id').notNull(),
        createdAt: timestamp('created_at').notNull().defaultNow(),
        updatedAt: timestamp('updated_at').notNull().defaultNow(),
    },
    (table) => [
        foreignKey({
            name: 'fk_invitation_org_id',
            columns: [table.organizationId],
            foreignColumns: [organization.id],
        }).onDelete('cascade'),
        foreignKey({
            name: 'fk_invitation_inviter_id',
            columns: [table.inviterId],
            foreignColumns: [user.id],
        }).onDelete('cascade'),
    ]
).enableRLS()

export const team = pgTable(
    'team',
    {
        id: uuid('id').primaryKey().defaultRandom(),
        name: text('name').notNull(),
        organizationId: uuid('organization_id').notNull(),
        metadata: text('metadata'),
        createdAt: timestamp('created_at').notNull().defaultNow(),
        updatedAt: timestamp('updated_at').notNull().defaultNow(),
    },
    (table) => [
        foreignKey({
            name: 'fk_team_org_id',
            columns: [table.organizationId],
            foreignColumns: [organization.id],
        }).onDelete('cascade'),
    ]
).enableRLS()


export const teamMember = pgTable(
    'team_member',
    {
        id: uuid('id').primaryKey().defaultRandom(),
        teamId: uuid('team_id').notNull(),
        userId: uuid('user_id').notNull(),
        createdAt: timestamp('created_at').notNull().defaultNow(),
    },
    (table) => [
        foreignKey({
            name: 'fk_team_member_team_id',
            columns: [table.teamId],
            foreignColumns: [team.id],
        }).onDelete('cascade'),
        foreignKey({
            name: 'fk_team_member_user_id',
            columns: [table.userId],
            foreignColumns: [user.id],
        }).onDelete('cascade'),
    ]
).enableRLS()

export type Organization = typeof organization.$inferSelect
export type Member = typeof member.$inferSelect
export type Invitation = typeof invitation.$inferSelect
export type Team = typeof team.$inferSelect
export type OrganizationInsert = typeof organization.$inferInsert
export type MemberInsert = typeof member.$inferInsert
export type InvitationInsert = typeof invitation.$inferInsert
export type TeamInsert = typeof team.$inferInsert
