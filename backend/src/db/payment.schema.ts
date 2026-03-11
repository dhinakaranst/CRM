import {
    boolean,
    decimal,
    foreignKey,
    integer,
    jsonb,
    pgEnum,
    pgTable,
    text,
    timestamp,
    uuid,
} from 'drizzle-orm/pg-core'

import { organization } from './org.schema'

export const gatewayEnum = pgEnum('gateway', ['stripe', 'razorpay'])
export const planIntervalEnum = pgEnum('plan_interval', ['month', 'year'])

export const plan = pgTable('plan', {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    description: text('description'),
    interval: planIntervalEnum('interval').notNull(),
    price: integer('price').notNull(),
    currency: text('currency').notNull().default('INR'),
    stripePriceId: text('stripe_price_id').unique().notNull(),
    razorpayPlanId: text('razorpay_plan_id').unique().notNull(),
    active: boolean('active').notNull().default(true),
    limit: jsonb('limit').default({
        branchLimit: 0,
        employeeLimit: 0,
        customerLimit: 0,
        aiCreditLimit: 0,
    }),
    createdAt: timestamp('created_at').notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
}).enableRLS()

export const subscription = pgTable(
    'subscription',
    {
        id: uuid('id').primaryKey().defaultRandom(),
        plan: text('plan').notNull(),
        referenceId: text('reference_id').notNull(),
        planId: uuid('plan_id'),
        organizationId: uuid('organization_id'),

        gateway: gatewayEnum('gateway'),
        razorpayCustomerId: text('razorpay_customer_id'),
        razorpaySubscriptionId: text('razorpay_subscription_id'),
        stripeCustomerId: text('stripe_customer_id'),
        stripeSubscriptionId: text('stripe_subscription_id'),
        status: text('status').default('incomplete'),
        trialStart: timestamp('trial_start'),
        trialEnd: timestamp('trial_end'),
        periodStart: timestamp('period_start'),
        periodEnd: timestamp('period_end'),
        cancelAtPeriodEnd: boolean('cancel_at_period_end'),
        seats: integer('seats'),
        usage: jsonb('usage').default({
            aiCredit: 0,
            branch: 0,
            employee: 0,
            customer: 0,
        }),

        createdAt: timestamp('created_at', { withTimezone: true })
            .defaultNow()
            .notNull(),
        updatedAt: timestamp('updated_at', { withTimezone: true })
            .defaultNow()
            .notNull(),
    },
    (table) => [
        foreignKey({
            name: 'fk_subscription_plan_id',
            columns: [table.planId],
            foreignColumns: [plan.id],
        }).onDelete('cascade'),
        foreignKey({
            name: 'fk_subscription_org_id',
            columns: [table.organizationId],
            foreignColumns: [organization.id],
        }).onDelete('cascade'),
    ]
).enableRLS()

export const paymentOrderStatusEnum = pgEnum('payment_order_status', [
    'pending',
    'processing',
    'completed',
    'failed',
    'refunded',
])

export const paymentOrderPaymentStatusEnum = pgEnum(
    'payment_order_payment_status',
    [
        'created',
        'authorized',
        'captured',
        'failed',
        'refunded',
        'partially_refunded',
    ]
)

export const paymentOrder = pgTable(
    'payment_order',
    {
        id: uuid('id').primaryKey().defaultRandom(),
        organizationId: uuid('organization_id').notNull(),

        // Razorpay Order Details
        razorpayOrderId: text('razorpay_order_id').notNull().unique(),
        razorpayPaymentId: text('razorpay_payment_id'),
        razorpaySignature: text('razorpay_signature'),

        // Payment Details
        amount: integer('amount').notNull(), // Amount in paise (smallest currency unit)
        currency: text('currency').notNull().default('INR'),
        creditsToAdd: decimal('credits_to_add', { precision: 10, scale: 2 })
            .notNull(),
        creditsPerRupee: decimal('credits_per_rupee', { precision: 10, scale: 4 })
            .notNull()
            .default('1.0'), // Exchange rate

        // Status Tracking
        status: paymentOrderStatusEnum('status')
            .notNull()
            .default('pending'),
        paymentStatus: paymentOrderPaymentStatusEnum('payment_status'),

        // Metadata
        receipt: text('receipt'), // Order receipt identifier
        notes: jsonb('notes').default('{}'), // Additional metadata
        errorMessage: text('error_message'), // Error details if payment fails

        // Audit Fields
        createdAt: timestamp('created_at', { withTimezone: true })
            .notNull()
            .defaultNow(),
        updatedAt: timestamp('updated_at', { withTimezone: true })
            .notNull()
            .defaultNow(),
        completedAt: timestamp('completed_at', { withTimezone: true }),
    },
    (table) => [
        foreignKey({
            name: 'fk_payment_order_org_id',
            columns: [table.organizationId],
            foreignColumns: [organization.id],
        }).onDelete('cascade'),
    ]
).enableRLS()

export const creditTransaction = pgTable(
    'credit_transaction',
    {
        id: uuid('id').primaryKey().defaultRandom(),
        organizationId: uuid('organization_id'),
        amount: integer('amount').notNull(),
        balance: integer('balance').notNull(),
        type: text('type').notNull(),
        description: text('description'),
        paymentOrderId: uuid('payment_order_id'),
        createdAt: timestamp('created_at').notNull(),
    },
    (table) => [
        foreignKey({
            name: 'fk_credit_transaction_org_id',
            columns: [table.organizationId],
            foreignColumns: [organization.id],
        }).onDelete('cascade'),
        foreignKey({
            name: 'fk_credit_transaction_payment_order_id',
            columns: [table.paymentOrderId],
            foreignColumns: [paymentOrder.id],
        }).onDelete('set null'),
    ]
).enableRLS()

export const razorpayWebhookEvent = pgTable('razorpay_webhook_event', {
    id: uuid('id').primaryKey().defaultRandom(),
    eventId: text('event_id').notNull().unique(), // Razorpay event ID
    eventType: text('event_type').notNull(), // payment.captured, payment.failed, etc.

    // Payload
    payload: jsonb('payload').notNull(),

    // Processing Status
    processed: boolean('processed').notNull().default(false),
    processedAt: timestamp('processed_at', { withTimezone: true }),
    errorMessage: text('error_message'),

    // Audit
    createdAt: timestamp('created_at', { withTimezone: true })
        .notNull()
        .defaultNow(),
}).enableRLS()

export const defaultMessagePricing = pgTable('default_message_pricing', {
    id: uuid('id').primaryKey().defaultRandom(),
    servicePrice: decimal('service_price', { precision: 10, scale: 2 })
        .notNull()
        .default('0.00'),
    utilityPrice: decimal('utility_price', { precision: 10, scale: 2 })
        .notNull()
        .default('0.00'),
    marketingPrice: decimal('marketing_price', { precision: 10, scale: 2 })
        .notNull()
        .default('0.00'),
    authenticationPrice: decimal('authentication_price', {
        precision: 10,
        scale: 2,
    })
        .notNull()
        .default('0.00'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
}).enableRLS()

export const negotiatedPrice = pgTable('negotiated_price', {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    servicePrice: decimal('service_price', { precision: 10, scale: 2 })
        .notNull()
        .default('0.00'),
    utilityPrice: decimal('utility_price', { precision: 10, scale: 2 })
        .notNull()
        .default('0.00'),
    marketingPrice: decimal('marketing_price', { precision: 10, scale: 2 })
        .notNull()
        .default('0.00'),
    authenticationPrice: decimal('authentication_price', {
        precision: 10,
        scale: 2,
    })
        .notNull()
        .default('0.00'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
}).enableRLS()

export type Plan = typeof plan.$inferSelect
export type Subscription = typeof subscription.$inferSelect
export type PaymentOrder = typeof paymentOrder.$inferSelect
export type CreditTransaction = typeof creditTransaction.$inferSelect
export type RazorpayWebhookEvent = typeof razorpayWebhookEvent.$inferSelect