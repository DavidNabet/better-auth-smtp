import { Metadata } from "next";
import { unstable_cache } from "next/cache";
import { ReadonlyHeaders } from "next/dist/server/web/spec-extension/adapters/headers";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import LoadingIcon from "@/app/_components/LoadingIcon";
import Wrapper from "@/app/_components/Wrapper";
import TeamActivityFeed from "@/components/organizations/Activity";
import MemberList, {
  MemberHeader,
} from "@/components/organizations/MemberList";
import { auth } from "@/lib/auth";
import { getNotificationByOrgId } from "@/lib/notification/notification.utils";
import {
  getTeamDetails,
  getTeamMembersWithOrgRole,
  teamSelect,
} from "@/lib/organization/organization.utils";
import { hasServerOrgPermission } from "@/lib/permissions/permissions.actions";
import {
  GetTeamMembersProps,
  getCachedTeamMembers,
  getTeamMembers,
} from "@/lib/team/team.utils";
import { getCurrentUser } from "@/lib/user/user.utils";
import { cn } from "@/lib/utils";
import AppSection from "./_components/app-section";
import ChooseApp from "./_components/choose-app";
import TeamHeader from "./_components/header";

export const metadata: Metadata = {
  title: "Team",
};

export async function generateStaticParams() {
  return [{ slugTeamId: "/^[a-z0-9]+(?:[_-][a-zA-Z0-9]+)*$/" }];
}

async function getTeamsData(teamSlug: string) {
  const team = await getTeamDetails(teamSlug);
  const memberCount = await getTeamMembersWithOrgRole(team?.id || "");
  return { team, memberCount };
}

export default async function TeamDetails(
  props: PageProps<"/dashboard/orgs/[slug]/teams/[teamSlug]">,
) {
  const { teamSlug } = await props.params;
  const orgId = teamSlug.split("-")[1];
  const { currentUser } = await getCurrentUser();
  const permission = await hasServerOrgPermission("organization", "delete");

  const [{ team, memberCount }, notifications] = await Promise.all([
    getTeamsData(teamSlug),
    getNotificationByOrgId(orgId),
  ]);

  const getTeamMembers = getCachedTeamMembers(team?.id ?? "");

  const teamMembers = await getTeamMembers({
    tenantId: currentUser.id,
    teamId: team?.id ?? "",
    cursor: null,
    limit: 50,
  });

  if (!team || !memberCount) return notFound();

  return (
    <Wrapper>
      <TeamHeader organizationId={team.organizationId} teamInfo={team} />
      {team.apps.length >= 1 && <AppSection apps={team.apps} />}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-8">
        <div className="space-y-4 lg:col-span-2">
          <Suspense fallback={<LoadingIcon />}>
            <MemberHeader
              title="Tous nos membres"
              description="Membre inscrits dans l'équipe"
            >
              <MemberList
                teamId={team.id!}
                currentUserId={currentUser.id}
                currentUserRole={currentUser.members[0].role}
                members={teamMembers.members}
                isTeamMember={true}
              />
            </MemberHeader>
          </Suspense>
        </div>

        <div className="space-y-4">
          {permission && (
            <Suspense fallback={<LoadingIcon />}>
              <ChooseApp organizationId={team.organizationId} />
            </Suspense>
          )}
          <Suspense fallback={<LoadingIcon />}>
            <TeamActivityFeed activities={notifications} />
          </Suspense>
        </div>
      </div>
    </Wrapper>
  );
}
