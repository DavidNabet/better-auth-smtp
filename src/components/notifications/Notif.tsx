"use client";
import {
  InboxButton,
  InboxPanel,
  useInbox,
} from "@byo-oss/notifications/react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/auth.client";
import { buttonVariants } from "../ui/button";

export default function Notif() {
  const router = useRouter();
  return (
    <>
      <InboxButton
        client={authClient}
        buttonClassName={buttonVariants({ variant: "ghost", size: "icon" })}
        onNavigate={(href) => router.push(href)}
      />
    </>
  );
}
