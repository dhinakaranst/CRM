import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi'
import { swaggerUI } from '@hono/swagger-ui'
import { auth } from './auth'
import { cors } from 'hono/cors'

const app = new OpenAPIHono()

app.use('*', cors({
  origin: 'http://localhost:3000',
  credentials: true,
  allowMethods: ['POST', 'GET', 'OPTIONS', 'DELETE', 'PUT', 'PATCH'],
}))

app.onError((err, c) => {
  console.error("GLOBAL ERROR:", err);
  return c.json({ error: err.message }, 500);
})

import { db } from './db'
import { organization, member } from './db/org.schema'
import { user } from './db/users.schema'
import { customer, customAttribute, tag, customerTag, customerAssignment } from './db/entity.schema'
import { eq, and, desc, sql, isNotNull, asc, gte, inArray } from 'drizzle-orm'

app.all('/api/auth/*', (c) => auth.handler(c.req.raw))

// API v1 routes
app.get('/api/v1/user/branches', async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers })
  if (!session) return c.json({ error: 'Unauthorized' }, 401)

  const userId = session.user.id
  let activeOrgId = session.session.activeOrganizationId

  // Fallback: if no active org is set, but user has memberships, use the first one
  if (!activeOrgId) {
    const userMemberships = await db.select().from(member).where(eq(member.userId, userId)).limit(1)
    if (userMemberships[0]) {
      activeOrgId = userMemberships[0].organizationId
    }
  }

  // 1. Get current organization
  let currentOrg = null
  if (activeOrgId) {
    const orgs = await db.select().from(organization).where(eq(organization.id, activeOrgId))
    const memberships = await db.select().from(member).where(
      and(eq(member.organizationId, activeOrgId), eq(member.userId, userId))
    )
    if (orgs.length > 0) {
      currentOrg = { ...orgs[0], role: memberships[0]?.role || 'member' }
    }
  }

  // 2. Get branches of the current org (if it's an entity)
  let branches: any[] = []
  const isSuperAdmin = (session?.user as any)?.role === 'superadmin'

  if (isSuperAdmin && !activeOrgId) {
    // If superadmin has no active org, show all root entities
    branches = await db.select().from(organization).where(eq(organization.orgType, 'entity'))
  } else if (activeOrgId) {
    branches = await db.select().from(organization).where(eq(organization.parentId, activeOrgId))
  }

  // 3. Get parent organization (if current is a branch)
  let parentOrg = null
  if (currentOrg?.parentId) {
    const parents = await db.select().from(organization).where(eq(organization.id, currentOrg.parentId))
    if (parents[0]) {
      parentOrg = parents[0]
    }
  }

  return c.json({
    branches,
    currentOrganization: currentOrg,
    parentOrganization: parentOrg,
    total: branches.length
  })
})

app.post('/api/v1/user/organizations/switch', async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers })
  if (!session) return c.json({ error: 'Unauthorized' }, 401)

  const { organizationId } = await c.req.json()
  const isSuperAdmin = (session?.user as any)?.role === 'superadmin'

  // Verify user is a member of this org (skip for superadmin)
  if (!isSuperAdmin) {
    const memberships = await db.select().from(member).where(
      and(eq(member.organizationId, organizationId), eq(member.userId, session.user.id))
    )

    if (memberships.length === 0) {
      return c.json({ error: 'User is not a member of this organization' }, 403)
    }
  }

  // Update session active organization
  await auth.api.setActiveOrganization({
    headers: c.req.raw.headers,
    body: { organizationId }
  })

  return c.json({ success: true })
})

app.get('/api/v1/users', async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers })
  if (!session) return c.json({ error: 'Unauthorized' }, 401)

  const allUsers = await db.select().from(user).orderBy(desc(user.createdAt))

  return c.json({
    users: allUsers,
    total: allUsers.length
  })
})

app.post('/api/v1/user/create-account', async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers })
  if (!session) return c.json({ error: 'Unauthorized' }, 401)

  const { email, password, name } = await c.req.json();

  if (!email || !password) return c.json({ error: 'Email and password required' }, 400);

  try {
    // Check if user already exists
    const existing = await db.select().from(user).where(eq(user.email, email)).limit(1);

    if (existing.length === 0) {
      // Hit local auth endpoint to handle password hashing and user creation gracefully
      const res = await fetch((process.env.BASE_URL || 'http://localhost:8000') + '/api/auth/sign-up/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          password,
          name: name || email.split('@')[0],
        })
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => null);
        console.error("SignUp error:", errorData);
        return c.json({ error: 'Failed to create user account' }, 400);
      }

      const responseData = await res.json() as any;
      const createdUser = responseData?.user;

      if (createdUser?.id) {
        // Auto verify their email since an administrator created the account
        await db.update(user).set({ emailVerified: true }).where(eq(user.id, createdUser.id));
      } else {
        // Fallback if the response format changes
        await db.update(user).set({ emailVerified: true }).where(eq(user.email, email));
      }
    }

    return c.json({ success: true });
  } catch (error: any) {
    console.error(error);
    return c.json({ error: error.message }, 500);
  }
})

app.post('/api/v1/member/update-permissions', async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers })
  if (!session) return c.json({ error: 'Unauthorized' }, 401)

  const { memberId, permissions, role, employeeId, name, phone } = await c.req.json()

  // Verify requester is admin or owner or superadmin
  const userId = session.user.id
  const activeOrgId = session.session.activeOrganizationId
  if (!activeOrgId) return c.json({ error: 'No active organization' }, 400)

  const isSuperAdmin = (session?.user as any)?.role === 'superadmin'
  const requesterMembership = await db.select().from(member).where(
    and(eq(member.organizationId, activeOrgId), eq(member.userId, userId))
  ).limit(1)

  const requesterRole = requesterMembership[0]?.role
  if (!isSuperAdmin && requesterRole !== 'admin' && requesterRole !== 'owner') {
    return c.json({ error: 'Forbidden' }, 403)
  }

  try {
    // 1. Update member specific fields
    await db.update(member).set({
      customPermissions: permissions,
      role: role.toLowerCase(),
      employeeId,
      updatedAt: new Date()
    }).where(eq(member.id, memberId))

    // 2. Update user basic fields (Name, Phone)
    const memberRecord = await db.select({ userId: member.userId }).from(member).where(eq(member.id, memberId)).limit(1)
    if (memberRecord[0]?.userId) {
      await db.update(user).set({
        name,
        phone,
        updatedAt: new Date()
      }).where(eq(user.id, memberRecord[0].userId))
    }

    return c.json({ success: true })
  } catch (error: any) {
    if (error.message?.includes('unique constraint') || error.message?.includes('duplicate key')) {
      return c.json({ error: 'Employee ID already exists. Please use a unique ID.' }, 400)
    }
    return c.json({ error: error.message }, 500)
  }
})

// Customer Routes
app.get('/api/v1/customers', async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers })
  if (!session) return c.json({ error: 'Unauthorized' }, 401)

  const activeOrgId = session.session.activeOrganizationId
  if (!activeOrgId) return c.json({ customers: [], total: 0 })

  const userId = session.user.id
  const isSuperAdmin = (session?.user as any)?.role === 'superadmin'

  let userMemberId: string | null = null
  let isAdmin = false

  if (!isSuperAdmin) {
    const memberRecord = await db.select().from(member).where(
      and(eq(member.userId, userId), eq(member.organizationId, activeOrgId as string))
    ).limit(1)

    if (memberRecord.length > 0) {
      userMemberId = memberRecord[0].id
      isAdmin = ['admin', 'owner'].includes(memberRecord[0].role)
    }
  } else {
    isAdmin = true
  }

  try {
    const allCustomers = await db.select().from(customer)
      .where(eq(customer.organizationId, activeOrgId))
      .orderBy(desc(customer.createdAt))

    if (isAdmin) {
      return c.json({
        customers: allCustomers,
        total: allCustomers.length
      })
    }

    if (!userMemberId) return c.json({ customers: [], total: 0 }) // Failed to find member

    const assignments = await db.select().from(customerAssignment)

    // Member's assigned customer IDs
    const myAssignedIds = new Set(
      assignments.filter(a => a.memberId === userMemberId).map(a => a.customerId)
    )

    // All assigned customer IDs
    const allAssignedIds = new Set(assignments.map(a => a.customerId))

    // Filter: customer is assigned to me OR customer is not assigned to anyone
    const allowedCustomers = allCustomers.filter(c => myAssignedIds.has(c.id) || !allAssignedIds.has(c.id))

    return c.json({
      customers: allowedCustomers,
      total: allowedCustomers.length
    })
  } catch (error: any) {
    return c.json({ error: error.message }, 500)
  }
})

app.post('/api/v1/customers', async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers })
  if (!session) return c.json({ error: 'Unauthorized' }, 401)

  const activeOrgId = session.session.activeOrganizationId
  if (!activeOrgId) return c.json({ error: 'No active organization' }, 400)

  try {
    const data = await c.req.json()
    const newCustomer = await db.insert(customer).values({
      name: data.name,
      phone: data.phone,
      email: data.email,
      organizationId: activeOrgId,
      customAttributes: data.customAttributes || {},
      group: data.group,
    }).returning()

    return c.json({ success: true, customer: newCustomer[0] })
  } catch (error: any) {
    return c.json({ error: error.message }, 500)
  }
})

app.delete('/api/v1/customers/:id', async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers })
  if (!session) return c.json({ error: 'Unauthorized' }, 401)

  const id = c.req.param('id')
  const activeOrgId = session.session.activeOrganizationId

  try {
    await db.delete(customer).where(
      and(eq(customer.id, id), eq(customer.organizationId, activeOrgId as string))
    )
    return c.json({ success: true })
  } catch (error: any) {
    return c.json({ error: error.message }, 500)
  }
})

app.patch('/api/v1/customer/:id', async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers })
  if (!session) return c.json({ error: 'Unauthorized' }, 401)

  const id = c.req.param('id')
  const activeOrgId = session.session.activeOrganizationId

  try {
    const data = await c.req.json()

    await db.update(customer).set({
      name: data.name,
      email: data.email,
      phone: data.phone,
      group: data.group,
      tags: data.tags,
      reminder: data.reminder,
      reminderDateTime: data.reminderDateTime,
      updatedAt: new Date()
    }).where(
      and(eq(customer.id, id), eq(customer.organizationId, activeOrgId as string))
    )

    if (data.assignedTo && data.assignedTo !== 'none') {
      // For simplicity, attempt to delete existing assignments for this customer
      await db.delete(customerAssignment).where(eq(customerAssignment.customerId, id))

      // Try to find the member ID (in case frontend passed userId instead of memberId)
      // data.assignedTo is ideally member.id, but let's check just in case.
      let targetMemberId = data.assignedTo
      const memberRecord = await db.select().from(member).where(
        and(eq(member.userId, data.assignedTo), eq(member.organizationId, activeOrgId as string))
      ).limit(1)

      if (memberRecord.length > 0) {
        targetMemberId = memberRecord[0].id
      }

      await db.insert(customerAssignment).values({
        customerId: id,
        memberId: targetMemberId
      }).catch(e => console.error('Failed to insert assignment', e))
    }

    // if reminder null, then "Mark as done" handled here seamlessly
    return c.json({ success: true })
  } catch (error: any) {
    return c.json({ error: error.message }, 500)
  }
})

// Custom Attribute Routes
app.get('/api/v1/custom-attributes', async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers })
  if (!session) return c.json({ error: 'Unauthorized' }, 401)

  const activeOrgId = session.session.activeOrganizationId
  if (!activeOrgId) return c.json({ attributes: [] })

  try {
    const attrs = await db.select().from(customAttribute)
      .where(eq(customAttribute.organizationId, activeOrgId))
    return c.json({ attributes: attrs })
  } catch (error: any) {
    return c.json({ error: error.message }, 500)
  }
})

app.post('/api/v1/custom-attributes', async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers })
  if (!session) return c.json({ error: 'Unauthorized' }, 401)

  const activeOrgId = session.session.activeOrganizationId
  if (!activeOrgId) return c.json({ error: 'No active organization' }, 400)

  try {
    const data = await c.req.json()
    const newAttr = await db.insert(customAttribute).values({
      name: data.name,
      type: data.type,
      isOptional: data.isOptional || 'false',
      options: data.options,
      organizationId: activeOrgId,
    }).returning()

    return c.json({ success: true, attribute: newAttr[0] })
  } catch (error: any) {
    return c.json({ error: error.message }, 500)
  }
})

app.get('/api/v1/customer/follow-ups', async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers })
  if (!session) return c.json({ error: 'Unauthorized' }, 401)
  const activeOrgId = session.session.activeOrganizationId
  if (!activeOrgId) return c.json([])

  const userId = session.user.id
  const isSuperAdmin = (session?.user as any)?.role === 'superadmin'

  let userMemberId: string | null = null
  const memberRecord = await db.select().from(member).where(
    and(eq(member.userId, userId), eq(member.organizationId, activeOrgId as string))
  ).limit(1)

  if (memberRecord.length > 0) {
    userMemberId = memberRecord[0].id
  }

  try {
    if (!userMemberId && !isSuperAdmin) return c.json([])

    let followUps;
    if (isSuperAdmin) {
      followUps = await db.select().from(customer)
        .where(and(
          eq(customer.organizationId, activeOrgId as string),
          isNotNull(customer.reminder)
        ))
        .orderBy(asc(customer.reminderDateTime))
    } else {
      const assignedCustomerIdsQuery = db.select({ id: customerAssignment.customerId })
        .from(customerAssignment)
        .where(eq(customerAssignment.memberId, userMemberId as string))

      followUps = await db.select().from(customer)
        .where(and(
          eq(customer.organizationId, activeOrgId as string),
          isNotNull(customer.reminder),
          inArray(customer.id, assignedCustomerIdsQuery)
        ))
        .orderBy(asc(customer.reminderDateTime))
    }

    return c.json(followUps || [])
  } catch (error: any) {
    return c.json({ error: error.message }, 500)
  }
})

app.get('/api/v1/customer/growth', async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers })
  if (!session) return c.json({ error: 'Unauthorized' }, 401)
  const activeOrgId = session.session.activeOrganizationId
  if (!activeOrgId) return c.json({ data: [] })

  const days = parseInt(c.req.query('days') || '90')
  const startDate = new Date()
  startDate.setDate(startDate.getDate() - days)

  try {
    const customersInRange = await db.select({
      createdAt: customer.createdAt
    }).from(customer).where(and(
      eq(customer.organizationId, activeOrgId as string),
      gte(customer.createdAt, startDate)
    ))

    const counts: Record<string, number> = {}
    customersInRange.forEach(cust => {
      const d = cust.createdAt.toISOString().split('T')[0]
      counts[d] = (counts[d] || 0) + 1
    })

    const data = Object.entries(counts).map(([date, count]) => ({
      date,
      customers: count
    })).sort((a, b) => a.date.localeCompare(b.date))

    return c.json({ data })
  } catch (error: any) {
    return c.json({ error: error.message }, 500)
  }
})

// Example OpenAPI route for the CRM dashboard data
const dashboardRoute = createRoute({
  method: 'get',
  path: '/api/dashboard',
  responses: {
    200: {
      content: {
        'application/json': {
          schema: z.object({
            totalContacts: z.number(),
            activeDeals: z.number(),
            revenueMtd: z.number()
          }),
        },
      },
      description: 'Fetch Dashboard data',
    },
  },
})

app.openapi(dashboardRoute, async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers })
  // If user is superadmin, they get global stats
  const isSuperAdmin = (session?.user as any)?.role === 'superadmin'

  if (isSuperAdmin) {
    return c.json({
      totalContacts: 99999,
      activeDeals: 888,
      revenueMtd: 1000000
    })
  }

  return c.json({
    totalContacts: 1245,
    activeDeals: 42,
    revenueMtd: 24500
  })
})

// Generate OpenAPI Spec
app.doc('/doc', {
  openapi: '3.0.0',
  info: {
    version: '1.0.0',
    title: 'CRM API',
  },
})

// Serve Swagger UI
app.get('/swagger', swaggerUI({ url: '/doc' }))

export default {
  port: process.env.PORT || 8000,
  fetch: app.fetch,
}
