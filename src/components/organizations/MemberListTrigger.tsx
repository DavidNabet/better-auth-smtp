"use client";

import { Suspense } from "react";
import LoadingIcon from "@/app/_components/LoadingIcon";
import MemberList, {
  MemberHeader,
} from "@/components/organizations/MemberList";
import { Member } from "@/lib/types";

interface MemberListTriggerProps {
  teamId: string;
  currentUserId: string;
  members?: Member[];
}

export default function MemberListTrigger({
  teamId,
  currentUserId,
  members,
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
          members={members}
          isTeamMember={false}
        />
      </MemberHeader>
    </Suspense>
  );
}
