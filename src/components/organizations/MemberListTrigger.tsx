"use client";

import { Suspense } from "react";
import LoadingIcon from "@/app/_components/LoadingIcon";
import MemberList, {
  MemberHeader,
} from "@/components/organizations/MemberList";
import { Member } from "@/lib/types";

const fetchOrgMembers = async (
  orgId: string,
  cursor?: string,
  limit = 5,
  signal?: AbortSignal,
) => {
  const params = new URLSearchParams({
    limit: String(limit ?? 50),
  });
  if (cursor) params.set("cursor", cursor);
  const res = await fetch(`/api/organizations/${orgId}/members?${params}`, {
    signal,
  });
  if (!res.ok) throw new Error("Failed to fetch members");
  return res.json() as Promise<{
    members: Member[];
    nextCursor: string | null;
    total: number;
  }>;
};

interface MemberListTriggerProps {
  teamId: string;
  currentUserId: string;
  memberCount: number;
}

export default function MemberListTrigger({
  teamId,
  currentUserId,
  memberCount,
}: MemberListTriggerProps) {
  return (
    <Suspense fallback={<LoadingIcon />}>
      <MemberHeader
        title="Tous les membres"
        description="Membres inscrits dans l'organisation"
      >
        <MemberList
          teamId={teamId}
          currentUserId={currentUserId}
          initialCount={memberCount}
          fetchMembers={fetchOrgMembers}
          isTeamMember={false}
        />
      </MemberHeader>
    </Suspense>
  );
}
