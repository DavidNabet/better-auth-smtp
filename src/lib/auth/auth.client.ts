import { inboxClient } from "@byo-oss/notifications/client";
import { Role } from "@prisma/client";
import { createAuthClient as createAuthServer } from "better-auth/client";
import {
  adminClient,
  inferAdditionalFields,
  inferOrgAdditionalFields,
  organizationClient,
  twoFactorClient,
} from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import { auth } from "@/lib/auth";
import {
  admin as adm,
  dc,
  member,
  owner,
} from "../organization/organization.service";
import { ADMIN, ac, MEMBER, SUPER_ADMIN, USER } from "../user/user.service";

// Access role from server in the client
export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_APP_URL!,
  sessionOptions: {
    refetchOnWindowFocus: true,
  },
  plugins: [
    twoFactorClient(),
    inferAdditionalFields<typeof auth>(),
    adminClient({
      defaultRole: Role.USER,
      adminRoles: [Role.ADMIN, Role.MEMBER, Role.OWNER],
      ac,
      roles: {
        USER,
        MEMBER,
        ADMIN,
        SUPER_ADMIN,
      },
    }),
    organizationClient({
      dynamicAccessControl: {
        enabled: true,
      },
      requireEmailVerificationOnInvitation: true,
      ac: dc,
      roles: {
        // [Role.SUPER_ADMIN]: owner,
        owner,
        admin: adm,
        member,
      },
      teams: {
        enabled: true,
      },
      schema: inferOrgAdditionalFields<typeof auth>(),
    }),
    inboxClient(),
  ],
  fetchOptions: {
    onError: async (context) => {
      const { response } = context;
      if (response.status === 429) {
        const retryAfter = response.headers.get("X-Retry-After");
        console.log(`Rate limit exceeded. Retry after ${retryAfter} seconds`);
      }
    },
  },
});

export const authServer = createAuthServer({
  baseURL: process.env.NEXT_PUBLIC_APP_URL!,
  plugins: [
    twoFactorClient(),
    adminClient({
      defaultRole: Role.USER,
      adminRoles: [Role.ADMIN, Role.MEMBER],
      ac,
      roles: {
        USER,
        MEMBER,
        ADMIN,
        SUPER_ADMIN,
      },
    }),
    organizationClient(),
  ],
});
