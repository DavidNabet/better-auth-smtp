import MemberList, {
  MemberHeader,
} from "@/components/organizations/MemberList";
import { Member } from "@/lib/types";

interface MemberListSectionProps {
  teamId: string;
  currentUserId: string;
  members: Member[];
}

export default function MemberListSection({
  teamId,
  members,
  currentUserId,
}: MemberListSectionProps) {
  return (
    <MemberHeader
      title="Tous nos membres"
      description="Membre inscrits dans l'équipe"
    >
      <MemberList
        teamId={teamId}
        currentUserId={currentUserId}
        members={members}
        isTeamMember={true}
      />
    </MemberHeader>
  );
}
