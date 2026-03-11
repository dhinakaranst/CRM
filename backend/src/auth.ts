import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "./db";
import { organization, emailOTP } from "better-auth/plugins";
import * as usersSchema from "./db/users.schema";
import * as orgSchema from "./db/org.schema";
import { eq } from "drizzle-orm";
import nodemailer from "nodemailer";
import { ac, ownerRole, adminRole, hrRole, salesRole, developerRole, superadminRole } from "./permissions";

const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
    },
});

export const auth = betterAuth({
    baseURL: process.env.BASE_URL || "http://localhost:8000",
    trustedOrigins: ["http://localhost:3000"],
    advanced: {
        database: {
            generateId: "uuid",
        },
        useSecureCookies: false,
    },
    database: drizzleAdapter(db, {
        provider: "pg",
        schema: {
            ...usersSchema,
            ...orgSchema,
        },
    }),
    emailAndPassword: {
        enabled: true,
        requireEmailVerification: true,
    },
    socialProviders: {
        google: {
            clientId: process.env.GOOGLE_CLIENT_ID || "",
            clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
        },
    },
    account: {
        accountLinking: {
            enabled: true,
            // Automatically link accounts from trusted OAuth providers
            // without requiring email verification again.
            trustedProviders: ["google"],
        },
    },
    databaseHooks: {
        session: {
            create: {
                before: async (session) => {
                    try {
                        console.log("Creating session for user:", session.userId);
                        const existingMember = await db.select().from(orgSchema.member).where(eq(orgSchema.member.userId, session.userId)).limit(1);
                        return {
                            data: {
                                ...session,
                                activeOrganizationId: existingMember.length > 0 ? existingMember[0].organizationId : null,
                                activeTeamId: null,
                            },
                        };
                    } catch (e) {
                        console.error("DEBUG: session.create.before hook FAILED:", e);
                        // Return original session to avoid breaking the core flow at least
                        return { data: session };
                    }
                },
            },
        },
    },
    plugins: [
        organization({
            ac: ac,
            roles: {
                superadmin: superadminRole,
                owner: ownerRole,
                admin: adminRole,
                hr: hrRole,
                sales: salesRole,
                developer: developerRole
            },
            creatorRole: "owner",
            cancelPendingInvitationsOnReInvite: true,
            requireEmailVerificationOnInvitation: true,
            allowUserToCreateOrganization: async ({ user }) => {
                // If user is superadmin, allow multiple orgs
                if (user.role === 'superadmin') return true;

                // Otherwise, check if they already have an organization
                const existingMember = await db.select().from(orgSchema.member).where(eq(orgSchema.member.userId, user.id)).limit(1);
                return existingMember.length === 0;
            },
            async sendInvitationEmail(data) {
                try {
                    const inviteLink = `http://localhost:3000/accept-invitation/${data.id}`;
                    console.log(`Sending invitation email to ${data.email} for ${data.organization?.name}`);

                    const inviterName = data.inviter?.user?.name || "Someone";
                    const inviterEmail = data.inviter?.user?.email || "an administrator";
                    const orgName = data.organization?.name || "an organization";

                    await transporter.sendMail({
                        from: `"CRM Platform" <${process.env.EMAIL_USER}>`,
                        to: data.email,
                        subject: `You have been invited to join ${orgName}`,
                        html: `
                            <p>Hi there,</p>
                            <p><strong>${inviterName}</strong> (${inviterEmail}) has invited you to join their organization, <strong>${orgName}</strong>, on CRM Platform.</p>
                            <p>Click the link below to accept the invitation:</p>
                            <p><a href="${inviteLink}">Accept Invitation</a></p>
                            <p>If you have any questions, feel free to reply to this email.</p>
                        `,
                    });
                    console.log(`Successfully sent invitation email to ${data.email}`);
                } catch (error) {
                    console.error("Failed to send invitation email:", error);
                    // Don't throw here to avoid 500 if email fails, but maybe log it well!
                }
            },
            organizationHooks: {
                beforeCreateOrganization: async ({ organization, user }) => {
                    // Final check to prevent race conditions
                    if (user.role !== 'superadmin') {
                        const existing = await db.select().from(orgSchema.member).where(eq(orgSchema.member.userId, user.id)).limit(1);
                        if (existing.length > 0) {
                            throw new Error("You already belong to an organization.");
                        }
                    }

                    return {
                        data: {
                            ...organization,
                            orgType: "organization", // Standard organization type
                            metadata: JSON.stringify({
                                customField: "value",
                                createdAt: new Date().toISOString()
                            }),
                            limits: {
                                teamLimit: 10,
                                employeeLimit: 20,
                                customerLimit: 5000,
                                aiCreditLimit: 1000,
                            },
                            isActive: true,
                        }
                    };
                },
                afterCreateOrganization: async ({ organization, member, user }) => {
                    // e.g., create default resources, send notifications
                    console.log(`Organization ${organization.name} created by ${user.email}`);
                    // await setupDefaultResources(organization.id);
                },
                // Organization update hooks
                beforeUpdateOrganization: async ({ organization, user, member }) => {
                    // Validate updates, apply business rules
                    console.log(`Updating organization ${organization.id}`);
                    return {
                        data: {
                            ...organization,
                            name: organization.name?.trim(),
                        },
                    };
                },
                afterUpdateOrganization: async ({ organization, user, member }) => {
                    // Sync changes to external systems
                    if (organization) {
                        console.log(`Organization ${organization.name} was updated`);
                    }
                },
                // Organization delete hooks
                beforeDeleteOrganization: async ({ organization, user }: any) => {
                    // A callback to run before deleting the org
                    console.log(`Preparing to delete organization ${organization.name} by ${user.email}`);
                },
                afterDeleteOrganization: async ({ organization, user }: any) => {
                    // A callback to run after deleting the org
                    console.log(`Organization ${organization.name} successfully deleted by ${user.email}`);
                },
                // Member hooks
                beforeAddMember: async ({ member, user, organization }: any) => {
                    console.log(`Adding ${user.email} to ${organization.name}`);
                    // Example violation check
                    // if (user.banned) throw new APIError("BAD_REQUEST", { message: "User is banned" });
                    return {
                        data: member,
                    };
                },
                afterAddMember: async ({ member, user, organization }: any) => {
                    console.log(`Member ${user.email} added to ${organization.name}`);
                    // e.g., await sendWelcomeEmail(user.email, organization.name);
                },
                beforeRemoveMember: async ({ member, user, organization }: any) => {
                    console.log(`Removing ${user.email} from ${organization.name}`);
                    // e.g., await cleanupUserResources(user.id, organization.id);
                },
                afterRemoveMember: async ({ member, user, organization }: any) => {
                    console.log(`Member ${user.email} removed from ${organization.name}`);
                },
                beforeUpdateMemberRole: async ({ member, newRole, user, organization }: any) => {
                    console.log(`Updating role for ${user.email} to ${newRole}`);
                    return {
                        data: {
                            role: newRole,
                        },
                    };
                },
                afterUpdateMemberRole: async ({ member, previousRole, user, organization }: any) => {
                    console.log(`Role for ${user.email} changed from ${previousRole} to ${member.role}`);
                },
                // Invitation hooks
                beforeCreateInvitation: async (data: any) => {
                    console.log("DEBUG beforeCreateInvitation called with:", data);
                    const { invitation, inviter, organization } = data || {};
                    // Check if a user with this email already belongs to an organization
                    if (invitation?.email) {
                        const existingUser = await db.select().from(usersSchema.user).where(eq(usersSchema.user.email, invitation.email)).limit(1);
                        if (existingUser.length > 0) {
                            const existingMember = await db.select().from(orgSchema.member).where(eq(orgSchema.member.userId, existingUser[0].id)).limit(1);
                            if (existingMember.length > 0) {
                                throw new APIError("BAD_REQUEST", {
                                    message: "This user already belongs to an organization and cannot be invited.",
                                });
                            }
                        }
                    }

                    // Custom expiration logic
                    const customExpiration = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7); // 7 days

                    return {
                        data: {
                            ...invitation,
                            expiresAt: customExpiration,
                        },
                    };
                },
                afterCreateInvitation: async ({ invitation, inviter, organization }: any) => {
                    console.log(`Invitation created for ${invitation.email} in ${organization.name}`);
                },
                beforeAcceptInvitation: async ({ invitation, user, organization }: any) => {
                    // Check if user already has an organization
                    const existing = await db.select().from(orgSchema.member).where(eq(orgSchema.member.userId, user.id)).limit(1);
                    if (existing.length > 0) {
                        throw new Error("You are already a member of another organization.");
                    }
                    console.log(`${user.email} is accepting invitation to ${organization.name}`);
                },
                afterAcceptInvitation: async ({ invitation, member, user, organization }: any) => {
                    console.log(`${user.email} accepted invitation to ${organization.name}`);
                },
                beforeRejectInvitation: async ({ invitation, user, organization }: any) => {
                    console.log(`${user.email} is rejecting invitation to ${organization.name}`);
                },
                afterRejectInvitation: async ({ invitation, user, organization }: any) => {
                    console.log(`${user.email} rejected invitation to ${organization.name}`);
                },
                beforeCancelInvitation: async ({ invitation, cancelledBy, organization }: any) => {
                    console.log(`Cancelling invitation ${invitation.id} in ${organization.name}`);
                },
                afterCancelInvitation: async ({ invitation, cancelledBy, organization }: any) => {
                    console.log(`Invitation ${invitation.id} was cancelled`);
                },
                // Team hooks
                beforeCreateTeam: async ({ team, user, organization }: any) => {
                    return {
                        data: {
                            ...team,
                            createdAt: new Date(),
                            updatedAt: new Date(),
                        },
                    };
                },
                afterCreateTeam: async ({ team, user, organization }: any) => {
                    console.log(`Team ${team.name} created in ${organization.name}`);
                },
                beforeUpdateTeam: async ({ team, updates, user, organization }: any) => {
                    return {
                        data: {
                            ...updates,
                            name: updates.name?.toLowerCase(),
                        },
                    };
                },
                afterUpdateTeam: async ({ team, user, organization }: any) => {
                    console.log(`Team ${team.name} updated`);
                },
                beforeDeleteTeam: async ({ team, user, organization }: any) => {
                    console.log(`Deleting team ${team.name}`);
                },
                afterDeleteTeam: async ({ team, user, organization }: any) => {
                    console.log(`Team ${team.name} deleted`);
                },
                beforeAddTeamMember: async ({ teamMember, team, user, organization }: any) => {
                    console.log(`Adding ${user.email} to team ${team.name}`);
                },
                afterAddTeamMember: async ({ teamMember, team, user, organization }: any) => {
                    console.log(`Member ${user.email} added to team ${team.name}`);
                },
                beforeRemoveTeamMember: async ({ teamMember, team, user, organization }: any) => {
                    console.log(`Removing ${user.email} from team ${team.name}`);
                },
                afterRemoveTeamMember: async ({ teamMember, team, user, organization }: any) => {
                    console.log(`Member ${user.email} removed from team ${team.name}`);
                },
            },
            teams: {
                enabled: true,
                maximumTeams: 10,
                maximumMembersPerTeam: 20,
                allowRemovingAllTeams: false,
            }
        }),
        emailOTP({
            async sendVerificationOTP({ email, otp, type }: { email: string; otp: string; type: string }) {
                console.log(`Sending OTP: ${otp} for ${email} (${type})`);
                await transporter.sendMail({
                    from: `"CRM Platform" <${process.env.EMAIL_USER}>`,
                    to: email,
                    subject: "Your Verification Code",
                    html: `<p>Your verification code is: <strong>${otp}</strong></p>`,
                });
            },
            // Only send OTP when explicitly requested (e.g. user's own sign-up flow).
            // Do NOT auto-send on admin-initiated account creation / invitation flow.
            sendVerificationOnSignUp: false,
        }),
    ],
});
