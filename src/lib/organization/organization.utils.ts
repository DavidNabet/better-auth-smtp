import { Prisma } from "@prisma/client";
import { unstable_cache } from "next/cache";
import { headers } from "next/headers";
import { db } from "@/db";
import { auth } from "@/lib/auth";
import { Invitation } from "@/lib/types";
import { getCurrentUser, getUserById } from "@/lib/user/user.utils";

export const isAdminInOrg = async () => {
  try {
    const { success, error } = await auth.api.hasPermission({
      headers: await headers(),
      body: {
        permissions: {
          organization: ["update", "delete"],
        },
      },
    });

    if (error) {
      return {
        success: false,
        error: error || "Failed to check permissions",
      };
    }
    return success;
  } catch (error) {
    console.log(error);
    return {
      success: false,
      error: error || "Failed to check permissions",
    };
  }
};

// Organizations
export async function getOrganizations() {
  const { currentUser } = await getCurrentUser();

  try {
    const members = await db.member.findMany({
      where: { userId: currentUser.id },
    });

    const organizations = await db.organization.findMany({
      where: {
        id: {
          in: members.map((m) => m.organizationId),
        },
      },
      select: {
        name: true,
        slug: true,
        id: true,
      },
    });

    return organizations;
  } catch (error) {
    console.error(error);
    return [];
  }
}

export async function getActiveOrganization(userId: string) {
  const memberUser = await db.member.findFirst({
    where: {
      userId,
    },
  });

  if (!memberUser) {
    return null;
  }

  const activeOrganization = await db.organization.findFirst({
    where: { id: memberUser.organizationId },
  });

  return activeOrganization;
}

export async function getOrganizationBySlug(slug: string) {
  try {
    const organizationBySlug = await db.organization.findFirst({
      where: { slug },
      include: {
        members: {
          include: {
            user: true,
          },
        },
      },
    });
    return organizationBySlug;
  } catch (error) {
    console.error(error);
    return null;
  }
}
export async function getOrganizationById(organizationId: string) {
  try {
    return await db.organization.findUnique({
      where: { id: organizationId },
      select: {
        slug: true,
      },
    });
  } catch (error) {
    console.error(error);
    return null;
  }
}

// recuperer le statut des membres présents dans l'organization
export async function getMembersInvitationStatus(organizationId: string) {
  // Récupère tous les members confirmés de l'organization
  const confirmedMembers = await db.member.findMany({
    where: { organizationId },
    include: {
      user: true,
    },
  });

  // Récupère toutes les invitations en attente pour cette organization
  /*const pendingInvitations = await db.invitation.findMany({
    where: { organizationId },
    include: {
      user: true,
    },
  });*/

  // Transforme les membres confirmés au formate unifié
  const formattedMembers = confirmedMembers.map((member) => ({
    id: member.id,
    email: member.user.email,
    name: member.user.name,
    image: member.user.image,
    userId: member.userId,
    organizationId: member.organizationId,
    // status: "accepted" as const,
    role: member.role,
    createdAt: member.createdAt,
    // invitationId: member.,
    updatedAt: member.user.updatedAt,
  }));

  // Transforme les invitations en attente au format unifié
  /*const formattedInvitations = pendingInvitations.map((invitation) => ({
    status: invitation.status as string,
    role: invitation.role || "",
    invitationId: invitation.id,
    expiresAt: invitation.expiresAt,
    userId: invitation.user.id,
    updatedAt: invitation.user.updatedAt,
  }));*/

  return [...formattedMembers];
}

export async function getAdminMemberRole(organizationId: string) {
  try {
    const members = await db.member.findMany({
      where: { organizationId, role: { not: "member" } },
      include: {
        user: true,
      },
    });
    const formattedMembers = members.map((member) => ({
      id: member.id,
      email: member.user.email,
      name: member.user.name,
      image: member.user.image,
      userId: member.userId,
      organizationId: member.organizationId,
      // status: "accepted" as const,
      role: member.role,
      createdAt: member.createdAt,
      // invitationId: member.,
      updatedAt: member.user.updatedAt,
    }));
    return [...formattedMembers];
  } catch (error) {
    console.error(error);
    return [];
  }
}

// Recupérer l'id d'Organization sans passer par Member
export async function getInvitationsByOrgId(organizationId: string) {
  try {
    const invitations = await db.invitation.findMany({
      where: { organizationId },
      include: {
        user: {
          select: {
            name: true,
            email: true,
            image: true,
          },
        },
      },
    });
    return invitations;
  } catch (error) {
    console.error(error);
    return [];
  }
}

export async function getCurrentMember() {
  const { currentUser } = await getCurrentUser();

  const member = await db.member.findFirst({
    where: { userId: currentUser.id },
  });

  if (!member) {
    return null;
  }

  const user = await getUserById(member.userId);

  if (!user) return null;

  return user;
}

export async function getActiveMemberRole() {
  const { role } = await auth.api.getActiveMemberRole({
    headers: await headers(),
  });

  return { role };
}

// Filtrer les teams en fonction des organizations
export async function filterTeamsByOrganization(organizationId: string) {
  const { currentUser } = await getCurrentUser();
  try {
    // Get organizations the current user belongs to
    const memberships = await db.member.findMany({
      where: { userId: currentUser.id },
      select: {
        organization: { select: { name: true } },
        organizationId: true,
      },
    });

    const teams = await db.team.findMany({
      where: {
        organizationId,
        name: { notIn: memberships.map((m) => m.organization.name) },
      },
      include: {
        teamMembers: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                role: true,
                image: true,
                email: true,
              },
            },
          },
        },
        organization: {
          select: {
            slug: true,
          },
        },
      },
    });

    if (!memberships.some((m) => m.organizationId === organizationId)) {
      return [];
    }

    return teams;
  } catch (error) {
    console.error(error);
    return [];
  }
}

export async function getTeamMembersWithOrgRole(teamId: string) {
  // Single query: team members + their org role via join
  return db.teamMember.findMany({
    where: { teamId },
    select: {
      id: true,
      userId: true,
      createdAt: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
          members: {
            where: { role: { not: "member" } },
            select: { role: true, organizationId: true },
          },
        },
      },
      team: { select: { organizationId: true } },
    },
  });
}

export const teamSelect = {
  id: true,
  name: true,
  logo: true,
  description: true,
  organizationId: true,
  teamMembers: {
    select: {
      user: true,
    },
  },
  apps: true,
} satisfies Prisma.TeamSelect;

export async function getTeamDetails(teamSlug: string) {
  return await db.team.findFirst({
    where: { slug: teamSlug },
    select: teamSelect,
  });
}

// Don't create the same team name
export async function findTeamByName(teamName: string, organizationId: string) {
  const team = await db.team.findFirst({
    where: {
      name: { equals: teamName },
      AND: {
        organizationId: organizationId,
      },
    },
  });

  return team;
}

// TODO : Gérer les permissions d'accès pour les membres

// Create default teams for init
// Chaque organization a ses propres teams
export async function createDefaultTeams(
  organizationId: string,
  userId: string,
) {
  // Crée deux équipes par défaut pour une organisation donnée.
  // - "Admin": pour les rôles admin et owner
  // - "Moderation": pour les rôles admin, owner et member
  // Remarque:
  //   Le mapping des permissions/roles est géré par l'access control (voir organization.service.ts).
  //   Ici, on crée uniquement les entités Team et on évite les doublons par nom au sein d'une même organization.
  try {
    if (!organizationId) {
      throw new Error("organizationId manquant");
    }

    // Vérifier si les équipes existent déjà pour éviter de créer des doublons.
    const moderationTeam = await findTeamByName("Moderation", organizationId);

    const ops: Promise<unknown>[] = [];

    if (!moderationTeam) {
      ops.push(
        db.team.create({
          data: {
            name: "Moderation",
            description:
              "Equipe de modération (accès: roles admin, owner, member).",
            organizationId,
            slug: `moderation-${organizationId.toLowerCase()}`,
            teamMembers: {
              create: {
                userId,
              },
            },
          },
        }),
      );
    }

    if (ops.length > 0) {
      await Promise.all(ops);
    }

    return { success: true } as const;
  } catch (error) {
    console.error("Erreur createDefaultTeams:", error);
    return {
      success: false,
      error: (error as Error)?.message ?? String(error),
    } as const;
  }
}

export type MemberByOrgProps = {
  tenantId?: string;
  orgId: string;
  cursor?: string | null;
  limit?: number;
};

export const getCachedMembers = (organizationId: string) =>
  unstable_cache(
    async ({ tenantId, orgId }: MemberByOrgProps) =>
      getMembersByOrganization({ tenantId, orgId }),
    [`all-members`, organizationId],
    { tags: [`all-members:${organizationId}`] },
  );

export async function getMembersByOrganization({
  tenantId,
  orgId,
  cursor,
  limit = 50,
}: MemberByOrgProps) {
  // P1.2 — IDOR : un user authentifié mais non membre ne doit pas lister les membres.
  const isMember = await db.member.findFirst({
    where: { organizationId: orgId, userId: tenantId },
  });
  if (!isMember) {
    throw new Error("Member not found");
  }

  const take = Math.max(1, Math.min(limit, 100));

  const members = await db.member.findMany({
    where: { organizationId: orgId },
    take: take + 1,
    cursor: cursor ? { id: cursor } : undefined,
    orderBy: { createdAt: "asc" },
    select: {
      role: true,
      createdAt: true,
      id: true,
      organizationId: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
          updatedAt: true,
        },
      },
    },
  });

  let nextCursor: string | null = null;
  if (members.length > take) {
    const next = members.pop();
    nextCursor = next!.id;
  }

  // format to receive updatedAt field
  const formatted = members.map((m) => ({
    id: m.id,
    userId: m.user.id,
    name: m.user.name ?? "",
    email: m.user.email,
    image: m.user.image,
    organizationId: m.organizationId,
    role: m.role ?? "member",
    createdAt: m.createdAt ?? new Date(),
    updatedAt: m.user.updatedAt,
  }));

  return {
    members: formatted,
    nextCursor,
    total: formatted.length,
  };
}
