import z from "zod";

// Name, slug, description, logo, organization
export const inviteSchema = z.object({
  email: z
    .email({
      pattern: z.regexes.email,
      error: "Entrer une adresse mail valide",
    })
    .trim()
    .min(1, "L'email est requis"),

  role: z.enum(["owner", "admin", "member"] as const).default("member"),

  organizationId: z.string().min(1, "Org Id is required").optional(),
});

export const addTeamMemberSchema = z.object({
  email: z
    .email({
      pattern: z.regexes.email,
      error: "Entrer une adresse mail valide",
    })
    .trim()
    .min(1, "L'email est requis"),
  teamId: z.string().min(1, "Team Id is required"),
});

export const createOrganizationSchema = z.object({
  organizationId: z.string().min(1, "Org Id is required").optional(),
  name: z.string().trim().min(1, "Le nom de l'organization est requis"),
  slug: z.string().trim(),
  logo: z.string().nullable().optional(),
});

export const createTeamSchema = z.object({
  organizationId: z.string().min(1, "Org Id is required"),
  name: z.string().trim().min(1, "Le nom de la team est requis"),
  description: z.string().trim().max(150).optional(),
});

export const setTeamToAppSchema = z.object({
  appName: z
    .string({ error: "Indiquez un nom" })
    .min(1, "Le nom de l\'app est requise"),
  teamSlug: z.string().min(1, "Team slug is required").trim(),
});

export type InviteSchema = z.output<typeof inviteSchema>;
export type CreateTeamSchema = z.output<typeof createTeamSchema>;
