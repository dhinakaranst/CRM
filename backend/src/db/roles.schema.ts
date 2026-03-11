import {
    boolean,
    foreignKey,
    pgEnum,
    pgTable,
    text,
    timestamp,
    uuid,
} from 'drizzle-orm/pg-core'

import { member, organization } from './org.schema'

// Role type and status enums for organization roles
export const roleTypeEnum = pgEnum('role_type', [
    'system',
    'admin',
    'manager',
    'specialist',
    'member',
])

export const roleStatusEnum = pgEnum('role_status', [
    'active',
    'inactive',
    'pending',
    'suspended',
])

// Permission category and action enums for role permissions
export const permissionCategoryEnum = pgEnum('permission_category', [
    'organization',
    'member',
    'invitation',
    'branch',
    'product',
    'order',
    'finance',
    'analytics',
    'settings',
    'plan',
])

export const permissionActionEnum = pgEnum('permission_action', [
    'create',
    'read',
    'update',
    'delete',
    'invite',
    'manage',
    'publish',
    'export',
    'approve',
])

export const permissionStatusEnum = pgEnum('permission_status', [
    'active',
    'inactive',
    'pending',
    'suspended',
])

export const role = pgTable('role', {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    type: roleTypeEnum('type').notNull(),
    status: roleStatusEnum('status').notNull().default('active'),
    description: text('description'),
    createdAt: timestamp('createdAt').defaultNow().notNull(),
    updatedAt: timestamp('updatedAt').defaultNow().notNull(),
}).enableRLS()

export const permission = pgTable('permission', {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull().unique(),
    category: permissionCategoryEnum('category').notNull(),
    resource: text('resource').notNull(),
    action: permissionActionEnum('action').notNull(),
    contextRequired: boolean('context_required').notNull().default(false),
    status: permissionStatusEnum('status').notNull().default('active'),
    description: text('description'),
    createdAt: timestamp('createdAt').defaultNow().notNull(),
    updatedAt: timestamp('updatedAt').defaultNow().notNull(),
}).enableRLS()

export const rolePermission = pgTable(
    'role_permission',
    {
        id: uuid('id').primaryKey().defaultRandom(),
        roleId: uuid('role_id').notNull(),
        permissionId: uuid('permission_id').notNull(),
        createdAt: timestamp('createdAt').defaultNow().notNull(),
        updatedAt: timestamp('updatedAt').defaultNow().notNull(),
    },
    (table) => [
        foreignKey({
            name: 'fk_role_permission_role_id',
            columns: [table.roleId],
            foreignColumns: [role.id],
        }).onDelete('cascade'),
        foreignKey({
            name: 'fk_role_permission_permission_id',
            columns: [table.permissionId],
            foreignColumns: [permission.id],
        }).onDelete('cascade'),
    ]
).enableRLS()

export const roleMember = pgTable(
    'role_member',
    {
        id: uuid('id').primaryKey().defaultRandom(),
        memberId: uuid('memberId').notNull(),
        roleId: uuid('role_id').notNull(),
        organizationId: uuid('organizationId').notNull(),
        status: roleStatusEnum('status').notNull().default('active'),
        createdAt: timestamp('createdAt').defaultNow().notNull(),
        updatedAt: timestamp('updatedAt').defaultNow().notNull(),
    },
    (table) => [
        foreignKey({
            name: 'fk_role_member_member_id',
            columns: [table.memberId],
            foreignColumns: [member.id],
        }).onDelete('cascade'),
        foreignKey({
            name: 'fk_role_member_role_id',
            columns: [table.roleId],
            foreignColumns: [role.id],
        }).onDelete('cascade'),
        foreignKey({
            name: 'fk_role_member_org_id',
            columns: [table.organizationId],
            foreignColumns: [organization.id],
        }).onDelete('cascade'),
    ]
).enableRLS()

export const roleMemberPermission = pgTable(
    'role_member_permission',
    {
        id: uuid('id').primaryKey().defaultRandom(),
        memberId: uuid('member_id').notNull(),
        permissionId: uuid('permission_id').notNull(),
        organizationId: uuid('organization_id').notNull(),
        granted: boolean('granted').notNull().default(true),
        granted_by: uuid('granted_by').notNull(),
        createdAt: timestamp('createdAt').defaultNow().notNull(),
        updatedAt: timestamp('updatedAt').defaultNow().notNull(),
    },
    (table) => [
        foreignKey({
            name: 'fk_role_member_permission_member_id',
            columns: [table.memberId],
            foreignColumns: [member.id],
        }).onDelete('cascade'),
        foreignKey({
            name: 'fk_role_member_permission_permission_id',
            columns: [table.permissionId],
            foreignColumns: [permission.id],
        }).onDelete('cascade'),
        foreignKey({
            name: 'fk_role_member_permission_org_id',
            columns: [table.organizationId],
            foreignColumns: [organization.id],
        }).onDelete('cascade'),
        foreignKey({
            name: 'fk_role_member_permission_granted_by',
            columns: [table.granted_by],
            foreignColumns: [member.id],
        }).onDelete('cascade'),
    ]
).enableRLS()

export const permissionContext = pgTable(
    'permission_context',
    {
        id: uuid('id').primaryKey().defaultRandom(),
        memberPermissionId: uuid('member_permission_id').notNull(),
        context: text('context').notNull(),
        contextId: uuid('context_id')
            .notNull()
            .references(() => organization.id, { onDelete: 'cascade' }),
        createdAt: timestamp('createdAt').defaultNow().notNull(),
        updatedAt: timestamp('updatedAt').defaultNow().notNull(),
    },
    (table) => [
        foreignKey({
            name: 'fk_member_permission_id',
            columns: [table.memberPermissionId],
            foreignColumns: [roleMemberPermission.id],
        }),
    ]
).enableRLS()

export type Role = typeof role.$inferSelect
export type Permission = typeof permission.$inferSelect
export type RoleMember = typeof roleMember.$inferSelect
export type RolePermission = typeof rolePermission.$inferSelect
export type RoleMemberPermission = typeof roleMemberPermission.$inferSelect
export type PermissionContext = typeof permissionContext.$inferSelect