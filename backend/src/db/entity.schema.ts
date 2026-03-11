import {
    foreignKey,
    jsonb,
    pgEnum,
    pgTable,
    text,
    timestamp,
    uuid,
} from 'drizzle-orm/pg-core'
import { z } from 'zod'

import { member, organization } from './org.schema'

export const attributeTypeEnum = pgEnum('attribute_type', [
    'text',
    'date',
    'dropdown',
    'multiselect',
])

export const customAttribute = pgTable(
    'custom_attribute',
    {
        id: uuid('id').primaryKey().defaultRandom(),
        name: text('name').notNull(),
        type: attributeTypeEnum('type').notNull().default('text'),
        isOptional: text('is_optional').notNull().default('false'),
        options: jsonb('options').$type<string[]>(),
        organizationId: uuid('organization_id').notNull(),
        createdAt: timestamp('created_at', { withTimezone: true })
            .defaultNow()
            .notNull(),
    },
    (table) => [
        foreignKey({
            name: 'fk_custom_attribute_org_id',
            columns: [table.organizationId],
            foreignColumns: [organization.id],
        }).onDelete('cascade'),
    ]
).enableRLS()

export const customer = pgTable(
    'customer',
    {
        id: uuid('id').primaryKey().defaultRandom(),
        name: text('name').notNull(),
        phone: text('phone'),
        email: text('email'),
        customAttributes: jsonb('custom_attributes').default({}).notNull(),
        group: text('group'),
        reminder: text('reminder'),
        reminderDateTime: text('reminder_date_time'),
        organizationId: uuid('organization_id').notNull(),
        createdAt: timestamp('created_at', { withTimezone: true })
            .defaultNow()
            .notNull(),
        updatedAt: timestamp('updated_at', { withTimezone: true })
            .defaultNow()
            .notNull(),
    },
    (table) => [
        foreignKey({
            name: 'fk_customer_org_id',
            columns: [table.organizationId],
            foreignColumns: [organization.id],
        }).onDelete('cascade'),
    ]
).enableRLS()

// Junction table for customer-employee assignments
export const customerAssignment = pgTable(
    'customer_assignment',
    {
        id: uuid('id').primaryKey().defaultRandom(),
        customerId: uuid('customer_id').notNull(),
        memberId: uuid('member_id').notNull(),
        assignedAt: timestamp('assigned_at', { withTimezone: true })
            .defaultNow()
            .notNull(),
    },
    (table) => [
        foreignKey({
            name: 'fk_customer_assignment_customer_id',
            columns: [table.customerId],
            foreignColumns: [customer.id],
        }).onDelete('cascade'),
        foreignKey({
            name: 'fk_customer_assignment_member_id',
            columns: [table.memberId],
            foreignColumns: [member.id],
        }).onDelete('cascade'),
    ]
).enableRLS()

// Tag table for organization-specific tags
export const tag = pgTable(
    'tag',
    {
        id: uuid('id').primaryKey().defaultRandom(),
        name: text('name').notNull(),
        organizationId: uuid('organization_id').notNull(),
        createdAt: timestamp('created_at', { withTimezone: true })
            .defaultNow()
            .notNull(),
        updatedAt: timestamp('updated_at', { withTimezone: true })
            .defaultNow()
            .notNull(),
    },
    (table) => [
        foreignKey({
            name: 'fk_tag_org_id',
            columns: [table.organizationId],
            foreignColumns: [organization.id],
        }).onDelete('cascade'),
    ]
).enableRLS()

// Junction table for customer-tag assignments (many-to-many)
export const customerTag = pgTable(
    'customer_tag',
    {
        id: uuid('id').primaryKey().defaultRandom(),
        customerId: uuid('customer_id').notNull(),
        tagId: uuid('tag_id').notNull(),
        createdAt: timestamp('created_at', { withTimezone: true })
            .defaultNow()
            .notNull(),
    },
    (table) => [
        foreignKey({
            name: 'fk_customer_tag_customer_id',
            columns: [table.customerId],
            foreignColumns: [customer.id],
        }).onDelete('cascade'),
        foreignKey({
            name: 'fk_customer_tag_tag_id',
            columns: [table.tagId],
            foreignColumns: [tag.id],
        }).onDelete('cascade'),
    ]
).enableRLS()

export const insertCustomAttributeSchema = z.object({
    name: z.string().min(2, { message: 'Attribute name is required' }),
    type: z.enum(['text', 'date', 'dropdown', 'multiselect']),
    isOptional: z.string().default('false'),
    options: z.array(z.string()).optional(),
})

export const insertTagSchema = z.object({
    name: z.string().min(1, { message: 'Tag name is required' }),
})

export type Customer = typeof customer.$inferSelect
export type NewCustomer = typeof customer.$inferInsert
export type CustomAttribute = typeof customAttribute.$inferSelect
export type CustomerAssignment = typeof customerAssignment.$inferSelect
export type Tag = typeof tag.$inferSelect
export type NewTag = typeof tag.$inferInsert
export type CustomerTag = typeof customerTag.$inferSelect

// Extended Customer type with assignedTo field and tags for API responses
export type CustomerWithAssignments = Customer & {
    assignedTo: string[]
    tags?: Tag[]
    organizationName?: string
}
