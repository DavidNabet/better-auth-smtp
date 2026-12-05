"use client";

import { UserPlus } from "lucide-react";
import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useAuth } from "@/hooks/use-auth";
import { authClient } from "@/lib/auth/auth.client";
import { Button } from "../ui/button";

interface InviteDialogProps {
  title: string;
  children: React.ReactNode;
  btnText: string;
}

export default function InviteDialog({
  title,
  children,
  btnText,
}: InviteDialogProps) {
  const { session } = useAuth();
  const [canInvite, setCanInvite] = useState(false);

  useEffect(() => {
    if (!session) {
      setCanInvite(false);
      return;
    }
    authClient.organization
      .hasPermission({
        permissions: { invitation: ["create"] },
      })
      .then((result) => {
        setCanInvite(!result.error && result.data.success !== false);
      })
      .catch(() => {
        setCanInvite(false);
      });
  }, [session]);

  if (!session) return <p>Chargement en cours..</p>;
  if (!canInvite) return <p>Invite en cours...</p>;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button>
          <UserPlus className="size-4" />
          {btnText}
        </Button>
      </DialogTrigger>
      <DialogContent className="md:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            Invite someone to join your team
          </DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
