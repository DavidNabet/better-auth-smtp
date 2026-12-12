"use client";

import { useVirtualizer } from "@tanstack/react-virtual";
import {
  Crown,
  MoreVertical,
  RefreshCw,
  Shield,
  Trash2,
  User,
  UserCheck,
  Users,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
  ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";
import { toast } from "sonner";
import LoadingIcon from "@/app/_components/LoadingIcon";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { authClient } from "@/lib/auth/auth.client";
import { invalidateMemberCache } from "@/lib/organization/organization.action";
import { hasClientOrgPermission } from "@/lib/permissions/permissions.utils";
import { type Member } from "@/lib/types";
import { formatDate, formatRelativeTime, getInitials } from "@/lib/utils";

// actions optimistes possibles
type MemberAction =
  | { type: "remove"; memberId: string }
  | { type: "update-role"; memberId: string; role: string };

interface MemberListProps {
  teamId: string;
  currentUserId: string;
  currentUserRole: string;
  members?: Member[];
  isTeamMember: boolean;
}

export default function MemberList({
  teamId,
  currentUserId,
  currentUserRole,
  members = [],
  isTeamMember,
}: MemberListProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [optimisticsMembers, dispatchOptimistic] = useOptimistic(
    members,
    (currentMembers: Member[], action: MemberAction) => {
      switch (action.type) {
        case "remove":
          return currentMembers.filter(
            (member) => member.id !== action.memberId,
          );
        case "update-role":
          return currentMembers.map((member) =>
            member.id === action.memberId
              ? { ...member, role: action.role }
              : member,
          );
        default:
          return currentMembers;
      }
    },
  );

  // const virtualizer = useVirtualizer({
  //   count: serverMembers.length,
  //   getScrollElement: () => parentRef.current,
  //   estimateSize: () => 116,
  //   overscan: 6,
  //   useFlushSync: false,
  // });

  // const containerHeight = Math.min(virtualizer.getTotalSize(), 400);

  const getRoleIcon = useMemo(
    () => (role: string) => {
      switch (role) {
        case "owner":
          return Crown;
        case "admin":
          return Shield;
        case "member":
          return UserCheck;
        default:
          return User;
      }
    },
    [],
  );

  const getRoleBadgeVariant = useMemo(
    () => (role: string) =>
      role === "owner" ? "default" : role === "admin" ? "secondary" : "outline",
    [],
  );

  const handleRoleChange = async (member: Member, newRole: string) => {
    startTransition(async () => {
      dispatchOptimistic({
        type: "update-role",
        memberId: member.id,
        role: newRole,
      });
    });
    try {
      const res = await authClient.organization.updateMemberRole({
        role: newRole,
        memberId: member.id,
      });
      if (res.error) {
        toast.error(res.error.message);
        return;
      }
      toast.success(`Role updated to ${newRole}`);
      router.refresh();
    } catch {
      toast.error("Unable to update member role");
    }
  };

  const handleRemove = async (member: Member) => {
    startTransition(async () => {
      dispatchOptimistic({
        type: "remove",
        memberId: member.id,
      });
    });
    try {
      const res = await authClient.organization.removeMember({
        memberIdOrEmail: member.email,
        organizationId: member.organizationId,
        fetchOptions: {
          onError(context) {
            if (context.response.status === 401) {
              console.log(hasClientOrgPermission("owner", "member", "delete"));
            }
          },
        },
      });
      if (res.error) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Member removed");
      await invalidateMemberCache(member.organizationId);
      router.refresh();
    } catch {
      toast.error("Unable to remove member");
    }
  };

  const handleTeamMemberRemove = async (member: Member, teamId: string) => {
    startTransition(async () => {
      dispatchOptimistic({
        type: "remove",
        memberId: member.id,
      });
    });
    try {
      const res = await authClient.organization.removeTeamMember({
        teamId,
        userId: member.userId,
        fetchOptions: {
          onError(context) {
            if (context.response.status === 401) {
              hasClientOrgPermission("admin", "member", "delete");
            }
          },
        },
      });
      if (res.error) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Team Member removed");
      await invalidateMemberCache(member.organizationId, teamId);
      router.back();
    } catch {
      toast.error("Unable to remove team member");
    }

    console.log("handleTeamMemberRemove", member, teamId);
  };

  if (optimisticsMembers.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Users className="size-6" />
          </EmptyMedia>
          <EmptyTitle>No Members found</EmptyTitle>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <>
      <div
        className="border rounded-lg overflow-y-auto"
        // style={{ height: containerHeight }}
      >
        {/* <div
          style={{
            height: virtualizer.getTotalSize(),
            position: "relative",
            width: "100%",
          }}
        > */}
        {optimisticsMembers.map((member) => {
          // const member = members[virtualRow.index];
          return (
            // <div
            //   key={virtualRow.key}
            //   ref={virtualizer.measureElement}
            //   data-index={virtualRow.index}
            //   style={{
            //     position: "absolute",
            //     top: 0,
            //     left: 0,
            //     transform: `translateY(${virtualRow.start}px)`,
            //     width: "100%",
            //   }}
            // >
            <MemberRow
              key={member.id}
              member={member}
              currentUserId={currentUserId}
              currentUserRole={currentUserRole}
              getRoleIcon={getRoleIcon}
              getRoleVariant={getRoleBadgeVariant}
              onRoleChange={handleRoleChange}
              onRemove={handleRemove}
              onTeamMemberRemove={handleTeamMemberRemove}
              isTeamMember={isTeamMember}
              teamId={teamId}
              isPending={isPending}
            />
          );
          // </div>
        })}
      </div>
      {/* </div> */}
    </>
  );
}

function MemberRow({
  member,
  currentUserId,
  currentUserRole,
  getRoleIcon,
  getRoleVariant,
  onRoleChange,
  onRemove,
  onTeamMemberRemove,
  isTeamMember,
  teamId,
  isPending,
}: {
  member: Member;
  currentUserId: string;
  currentUserRole: string;
  getRoleIcon: (role: string) => typeof User;
  getRoleVariant: (role: string) => "default" | "secondary" | "outline";
  onRoleChange: (m: Member, role: string) => void;
  onRemove: (m: Member) => void;
  onTeamMemberRemove: (m: Member, t: string) => void;
  isTeamMember: boolean;
  teamId: string;
  isPending: boolean;
}) {
  const RoleIcon = getRoleIcon(member.role);
  const isCurrentUser = member.userId === currentUserId;
  const canModify =
    !isCurrentUser &&
    (currentUserRole === "owner" ||
      (currentUserRole === "admin" && member.role === "member"));
  return (
    <div className="flex items-center gap-4 p-4 transition-colors hover:bg-muted/50">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-center gap-2">
          <Avatar className="size-8">
            <AvatarImage alt={member.name!} src={member.image!} />
            <AvatarFallback>{getInitials(member.name!)}</AvatarFallback>
          </Avatar>
          <span className="font-medium text-sm truncate">{member.name}</span>
          {isCurrentUser && (
            <Badge className="text-xs" variant="secondary">
              You
            </Badge>
          )}
          <Badge className="text-xs" variant={getRoleVariant(member.role)}>
            <RoleIcon className="mr-1 size-3" />
            {member.role}
          </Badge>
        </div>
        <p className="text-muted-foreground text-sm">{member.email}</p>
        <div className="flex flex-wrap items-center gap-1 text-muted-foreground text-xs">
          <span>Joined {formatDate(member.createdAt)}</span>
          <span aria-hidden="true">•</span>
          <span>Active {formatRelativeTime(member.updatedAt)}</span>
        </div>
      </div>
      {canModify && (
        <MemberActionsDropdown
          member={member}
          onRoleChange={onRoleChange}
          onRemove={onRemove}
          onTeamMemberRemove={onTeamMemberRemove}
          isTeamMember={isTeamMember}
          teamId={teamId}
          isPending={isPending}
        />
      )}
    </div>
  );
}

function MemberActionsDropdown({
  member,
  onRemove,
  onRoleChange,
  onTeamMemberRemove,
  isTeamMember,
  teamId,
  isPending,
}: {
  member: Member;
  onRoleChange: (m: Member, role: string) => void;
  onRemove: (m: Member) => void;
  onTeamMemberRemove: (m: Member, t: string) => void;
  isTeamMember?: boolean;
  teamId: string;
  isPending?: boolean;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          aria-label={`More options for ${member.name}`}
          size="icon"
          type="button"
          variant="ghost"
          disabled={isPending}
        >
          <MoreVertical className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" collisionPadding={8} sideOffset={4}>
        {!isTeamMember ? (
          <>
            {member.role === "member" && (
              <DropdownMenuItem onClick={() => onRoleChange(member, "admin")}>
                <Shield className="size-4" />
                Promote to admin
              </DropdownMenuItem>
            )}
            {member.role === "admin" && (
              <DropdownMenuItem onClick={() => onRoleChange(member, "member")}>
                <UserCheck className="size-4" />
                Demote to Member
              </DropdownMenuItem>
            )}
            {member.role !== "viewer" && <DropdownMenuSeparator />}

            <DropdownMenuItem
              variant="destructive"
              onClick={() => onRemove(member)}
            >
              <Trash2 className="size-4" />
              Remove Member
            </DropdownMenuItem>
          </>
        ) : (
          <DropdownMenuItem
            variant="destructive"
            onClick={() => onTeamMemberRemove(member, teamId)}
          >
            <Trash2 className="size-4" />
            Remove Team Member
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export const MemberHeader = ({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) => {
  const router = useRouter();
  return (
    <Card className="w-full shadow-xs">
      <CardHeader>
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="flex flex-col gap-1">
            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
          <Button
            variant="outline"
            type="button"
            size="icon"
            onClick={() => router.refresh()}
          >
            <RefreshCw className="size-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
};
