import { createAccessControl } from "better-auth/plugins/access";
import { defaultStatements, adminAc, memberAc, ownerAc } from 'better-auth/plugins/organization/access';

const statement = {
    ...defaultStatements,
    employee: ["create", "read", "update", "delete"],
    payroll: ["create", "read", "update", "delete"],
    attendance: ["create", "read", "update", "delete"],
    customer: ["create", "read", "update", "delete"],
    lead: ["create", "read", "update", "delete"],
    project: ["create", "read", "share", "update", "delete"],
    team: ["create", "read", "update", "delete"],
} as const;

export const ac = createAccessControl(statement);

export const ownerRole = ac.newRole({
    ...ownerAc.statements,
    employee: ["create", "read", "update", "delete"],
    payroll: ["create", "read", "update", "delete"],
    attendance: ["create", "read", "update", "delete"],
    customer: ["create", "read", "update", "delete"],
    lead: ["create", "read", "update", "delete"],
    project: ["create", "read", "share", "update", "delete"],
    team: ["create", "read", "update", "delete"],
});

export const superadminRole = ac.newRole({
    ...ownerAc.statements,
    employee: ["create", "read", "update", "delete"],
    payroll: ["create", "read", "update", "delete"],
    attendance: ["create", "read", "update", "delete"],
    customer: ["create", "read", "update", "delete"],
    lead: ["create", "read", "update", "delete"],
    project: ["create", "read", "share", "update", "delete"],
    team: ["create", "read", "update", "delete"],
});

export const adminRole = ac.newRole({
    ...adminAc.statements,
    employee: ["create", "read", "update", "delete"],
    payroll: ["create", "read", "update"],
    attendance: ["create", "read", "update", "delete"],
    customer: ["create", "read", "update", "delete"],
    lead: ["create", "read", "update", "delete"],
    project: ["create", "read", "share", "update", "delete"],
    team: ["create", "read", "update", "delete"],
});

export const hrRole = ac.newRole({
    ...memberAc.statements,
    employee: ["create", "read", "update", "delete"],
    payroll: ["create", "read", "update", "delete"],
    attendance: ["create", "read", "update", "delete"],
    customer: ["read"],
    lead: ["read"],
    project: ["read"],
    team: ["read"],
});

export const salesRole = ac.newRole({
    ...memberAc.statements,
    employee: ["read"],
    payroll: [],
    attendance: ["read"],
    customer: ["create", "read", "update", "delete"],
    lead: ["create", "read", "update", "delete"],
    project: ["read"],
    team: ["read"],
});

export const developerRole = ac.newRole({
    ...memberAc.statements,
    employee: ["read"],
    payroll: [],
    attendance: ["read"],
    customer: ["read"],
    lead: ["read"],
    project: ["create", "read", "update", "delete"],
    team: ["read"],
});

