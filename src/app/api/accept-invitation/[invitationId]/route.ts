import { APIError } from "better-auth";
import { revalidateTag } from "next/cache";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { invalidateMemberCache } from "@/lib/organization/organization.action";
import { getOrganizationById } from "@/lib/organization/organization.utils";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ invitationId: string }> },
) {
  const { invitationId } = await params;

  try {
    const data = await auth.api.acceptInvitation({
      body: {
        invitationId,
      },
      headers: await headers(),
    });

    const slug = await getOrganizationById(data.member.organizationId);

    console.log("Statut de Invitation : ", data.invitation.status);

    revalidateTag(`all-members:${data.member.organizationId}`);

    return NextResponse.redirect(
      new URL(`/dashboard/orgs/${slug?.slug}`, req.url),
    );
  } catch (error) {
    if (error instanceof APIError) {
      console.error(error.body);
    }
    return NextResponse.redirect(
      new URL("/auth/signup?error=invitation_not_found", req.url),
    );
  }
}
