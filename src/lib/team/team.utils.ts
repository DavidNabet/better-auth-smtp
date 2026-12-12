import { unstable_cache } from "next/cache";
import { headers } from "next/headers";
import { db } from "@/db";
import { auth } from "@/lib/auth";

export type GetTeamMembersProps = {
  tenantId?: string;
  teamId: string;
  cursor?: string | null;
  limit?: number;
};

export const getCachedTeamMembers = (teamId: string) => {
  return unstable_cache(
    async ({ tenantId, teamId }: GetTeamMembersProps) =>
      getTeamMembers({ tenantId, teamId }),
    [`team-members:${teamId}`],
    { tags: [`team-members:${teamId}`], revalidate: 60 },
  );
};

export async function getTeamMembers({
  tenantId,
  teamId,
  cursor,
  limit = 50,
}: GetTeamMembersProps) {
  // const session = await auth.api.getSession({ headers: await headers() });
  // if (!session) {
  //   throw new Error("Unauthorized");
  // }

  // const { success } = await auth.api.hasPermission({
  //   headers: await headers(),
  //   body: {
  //     permissions: {
  //       team: ["list"],
  //     },
  //   },
  // });

  // if (!success) {
  //   throw new Error("Forbidden");
  // }

  console.log("teamId: ", teamId);

  const team = await db.team.findUnique({
    where: { id: teamId },
    select: { organizationId: true },
  });
  if (!team) {
    throw new Error("Not found");
  }

  const isMember = await db.member.findFirst({
    where: { organizationId: team.organizationId, userId: tenantId },
  });
  if (!isMember) {
    throw new Error("Forbidden");
  }

  const take = Math.max(1, Math.min(limit, 100));

  const members = await db.teamMember.findMany({
    where: { teamId },
    take: take + 1,
    cursor: cursor ? { id: cursor } : undefined,
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      userId: true,
      createdAt: true,
      team: {
        select: { organizationId: true },
      },
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
          updatedAt: true,
          members: {
            where: { role: { not: "member" } },
            select: {
              role: true,
              organizationId: true,
            },
          },
        },
      },
    },
  });

  let nextCursor: string | null = null;
  if (members.length > take) {
    const next = members.pop();
    nextCursor = next!.id;
  }

  const formatted = members.map((m) => ({
    id: m.id,
    userId: m.userId,
    name: m.user.name ?? "",
    email: m.user.email,
    image: m.user.image,
    organizationId: m.team.organizationId,
    role: m.user.members[0]?.role ?? "member",
    createdAt: m.createdAt ?? new Date(),
    updatedAt: m.user.updatedAt,
  }));

  return {
    members: formatted,
    nextCursor,
    total: formatted.length,
  };
}
