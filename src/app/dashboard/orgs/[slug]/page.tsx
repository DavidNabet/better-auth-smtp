import dynamic from "next/dynamic";
import { notFound, redirect } from "next/navigation";
import { Metadata } from "next/types";
import { Suspense } from "react";
import LoadingIcon from "@/app/_components/LoadingIcon";
import Wrapper from "@/app/_components/Wrapper";
import AppsList from "@/components/apps/AppsList";
import MemberList, {
  MemberHeader,
} from "@/components/organizations/MemberList";
import Teams from "@/components/organizations/Teams";
import { getAppsByOrgSlug } from "@/lib/app/app.utils";
import {
  getCachedMembers,
  getOrganizationBySlug,
} from "@/lib/organization/organization.utils";
import { getCurrentUser } from "@/lib/user/user.utils";

export const metadata: Metadata = {
  title: "Organization Details",
};
const TeamInvitations = dynamic(
  () => import("@/components/organizations/TeamInvitations"),
);

export default async function OrganizationPage(
  props: PageProps<"/dashboard/orgs/[slug]">,
) {
  const { slug } = await props.params;

  const [organization, currentUser, apps] = await Promise.all([
    getOrganizationBySlug(slug),
    getCurrentUser().then((r) => r.currentUser),
    getAppsByOrgSlug(slug),
  ]);

  const isMember = organization?.members.some(
    (m) => m.userId === currentUser.id,
  );

  if (!organization) notFound();

  if (!isMember) {
    redirect("/dashboard");
  }

  const getMembers = getCachedMembers(organization!.id);

  const orgMembers = await getMembers({
    orgId: organization!.id,
    cursor: null,
    limit: 50,
  });

  return (
    <Wrapper>
      <div className="my-6">
        <h2 className="font-bold text-3xl">{organization?.name}</h2>
      </div>
      <Suspense fallback={<LoadingIcon />}>
        <AppsList apps={apps!} organizationId={organization!.id} />
      </Suspense>
      <Suspense fallback={<LoadingIcon />}>
        <Teams organizationId={organization!.id} />
      </Suspense>
      <div className="grid gap-4 sm:grid-cols-2">
        <Suspense fallback={<LoadingIcon />}>
          <MemberHeader
            title="Tous les membres"
            description="Membres inscrits dans l'organisation"
          >
            <MemberList
              teamId={organization!.id}
              currentUserId={currentUser.id}
              currentUserRole={
                organization.members.find((m) => m.userId === currentUser.id)
                  ?.role ?? "member"
              }
              members={orgMembers.members}
              isTeamMember={false}
            />
          </MemberHeader>
        </Suspense>
        <Suspense fallback={<LoadingIcon />}>
          <TeamInvitations organizationId={organization!.id} />
        </Suspense>
      </div>
    </Wrapper>
  );
}
