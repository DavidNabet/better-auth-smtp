"use server";

import { APIError } from "better-auth/api";
import { truncate } from "fs";
import { revalidatePath, revalidateTag } from "next/cache";
import { headers as head } from "next/headers";
import { db } from "@/db";
import { auth } from "@/lib/auth";
import {
  addTeamMemberSchema,
  createTeamSchema,
  inviteSchema,
  setTeamToAppSchema,
} from "@/lib/organization/organization.schema";
import { ActionState } from "../feedback/feedback.types";
import { toAction, toActionState } from "../feedback/feedback.utils";
import { hasServerOrgPermission } from "../permissions/permissions.actions";
import { ErrorTypes } from "../user/user.actions";
import { getCurrentUser } from "../user/user.utils";
import { getOrganizationById } from "./organization.utils";

// TODO: Faire un check côté DB de l'OrgId, s'il est invalide, on peut quand même lire les informations lié à l'organization (les membres, etc...)

export async function createOrganization(data: { name: string; slug: string }) {
  const session = await auth.api.getSession({ headers: await head() });
  if (!session) throw new Error("Non authentifié");

  const org = await auth.api.createOrganization({
    body: { ...data, userId: session.user.id },
    headers: await head(),
  });

  revalidateTag("organizations");
  revalidateTag("organization"); // pour getCachedOrganization
  return org;
}

export async function inviteMember(
  formState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const data = Object.fromEntries(formData);
  const validatedFields = inviteSchema.safeParse(data);
  if (!validatedFields.success) {
    return toAction<typeof inviteSchema>(validatedFields.error, "ERROR");
  }

  const { email, organizationId, role } = validatedFields.data;

  // const { session } = await getCurrentUser();

  try {
    const orgSlug = await getOrganizationById(organizationId ?? "");
    if (!(await hasServerOrgPermission("invitation", "create"))) {
      return toActionState(
        "You don't have permission to perform this action",
        "ERROR",
      );
    }
    const invitation = await auth.api.createInvitation({
      body: {
        email,
        role,
        organizationId,
        resend: true,
      },
      headers: await head(),
    });
    console.log("invitation: ", invitation);

    revalidatePath(`/dashboard/orgs/${orgSlug?.slug}`, "layout");
    // revalidateTag(`members:${organizationId}`);
    // revalidateTag("organization");
    return toActionState("Invitation sent to member", "SUCCESS");
  } catch (error) {
    if (error instanceof APIError) {
      console.log(error.message, error.body?.code);
      const errorCode = error.body?.code as ErrorTypes;
      switch (errorCode) {
        case "YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION":
          return toActionState(error.message, "ERROR");
        default:
          return toActionState("Something went wrong.", "ERROR");
      }
    }
    return toActionState("Something went wrong.", "ERROR");
  }
  //   revalidatePath("/dashboard/apps");
}
export async function addTeamMemberAction(
  formState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const data = Object.fromEntries(formData);
  const validatedFields = addTeamMemberSchema.safeParse(data);
  if (!validatedFields.success) {
    return toAction<typeof addTeamMemberSchema>(validatedFields.error, "ERROR");
  }

  const { teamId, email } = validatedFields.data;

  const user = await db.user.findUnique({ where: { email } });
  if (!user) throw new Error("User not found");

  // const { session } = await getCurrentUser();

  try {
    if (!(await hasServerOrgPermission("member", "update"))) {
      return toActionState(
        "You don't have permission to perform this action",
        "ERROR",
      );
    }
    const data = await auth.api.addTeamMember({
      body: {
        teamId,
        userId: user.id,
      },
      headers: await head(),
    });
    console.log("addTeamMember: ", data);
    // revalidateTag(`invalidations:${teamId}`);
    // revalidateTag("organization");
    return toActionState("Invitation sent to member", "SUCCESS");
  } catch (error) {
    if (error instanceof APIError) {
      console.log(error.message, error.body?.code);
      const errorCode = error.body?.code as ErrorTypes;
      switch (errorCode) {
        case "YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION":
          return toActionState(error.message, "ERROR");
        default:
          return toActionState("Something went wrong.", "ERROR");
      }
    }
    return toActionState("Something went wrong.", "ERROR");
  }
  //   revalidatePath("/dashboard/apps");
}

export async function invalidateMemberCache(
  organizationId: string,
  teamId?: string,
) {
  const session = await auth.api.getSession({ headers: await head() });
  if (!session) {
    throw new Error("Unauthorized");
  }

  revalidateTag(`all-members:${organizationId}`);

  if (teamId) {
    revalidateTag(`team-members:${teamId}`);
  }
}

export async function createTeam(
  formState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const data = Object.fromEntries(formData);
  const validatedFields = createTeamSchema.safeParse(data);

  if (!validatedFields.success) {
    return toAction<typeof createTeamSchema>(validatedFields.error, "ERROR");
  }

  const { name, organizationId, description } = validatedFields.data;

  await getCurrentUser();

  try {
    if (!(await hasServerOrgPermission("team", "create"))) {
      return toActionState(
        "You don't have permission to perform this action",
        "ERROR",
      );
    }
    const team = await auth.api.createTeam({
      body: {
        name,
        organizationId: organizationId!,
        description: description ?? undefined,
        slug: name.toLowerCase(),
      },
      headers: await head(),
    });
    console.log("team: ", team);
  } catch (error) {
    if (error instanceof APIError) {
      console.log(error.message, error.body?.code);
      const errorCode = error.body?.code as ErrorTypes;
      switch (errorCode) {
        case "TEAM_NOT_FOUND":
          return toActionState(error.message, "ERROR");
        default:
          return toActionState("Something went wrong.", "ERROR");
      }
    }
    throw error;
  }

  return toActionState("Team created successfully!!!", "SUCCESS");
}

export async function setTeamToApp(
  formState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const data = Object.fromEntries(formData);
  const validatedFields = setTeamToAppSchema.safeParse(data);
  if (!validatedFields.success) {
    return toAction<typeof setTeamToAppSchema>(validatedFields.error, "ERROR");
  }

  const { appName, teamSlug } = validatedFields.data;

  // const { session } = await getCurrentUser();

  const team = await db.team.findFirst({
    where: { slug: teamSlug },
    select: {
      id: true,
      apps: { select: { name: true } },
      organization: { select: { slug: true } },
    },
  });

  if (team?.apps.filter((k) => k.name === appName)) {
    return toActionState(
      "Cette application a déjà été enregistré au sein de l\'équipe",
      "ERROR",
    );
  }

  const app = await db.app.findFirst({
    where: {
      name: appName,
    },
    select: { id: true },
  });

  try {
    if (!(await hasServerOrgPermission("team", "update"))) {
      return toActionState(
        "You don't have permission to perform this action",
        "ERROR",
      );
    }
    const added = await db.app.update({
      where: {
        id: app?.id,
      },
      data: {
        teamId: team?.id,
      },
    });
    console.log("setActiveTeam: ", added);
    revalidatePath(
      `/dashboard/orgs/${team?.organization.slug}/teams/${teamSlug}`,
      "page",
    );
    // revalidateTag(`invalidations:${teamId}`);
    // revalidateTag("organization");
    return toActionState("App added successfully", "SUCCESS");
  } catch (error) {
    if (error instanceof APIError) {
      console.log(error.message, error.body?.code);
      const errorCode = error.body?.code as ErrorTypes;
      switch (errorCode) {
        case "YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION":
          return toActionState(error.message, "ERROR");
        default:
          return toActionState("Something went wrong.", "ERROR");
      }
    }
    return toActionState("Something went wrong.", "ERROR");
  }
  //   revalidatePath("/dashboard/apps");
}

export async function revalidateInvitations() {
  revalidateTag(`invitations`);
}
