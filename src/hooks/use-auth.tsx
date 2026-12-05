"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
// import { Session } from "@/lib/auth";
// import {
//   hasClientPermission,
//   RoleType,
// } from "@/lib/permissions/permissions.utils";
import { auth, Member } from "@/lib/auth";
import { authClient } from "@/lib/auth/auth.client";

type SessionServer = typeof auth.$Infer.Session & {
  member?: Member | null;
};

function sessionDto(data: SessionServer | null | undefined) {
  if (!data) return null;
  return {
    sessionId: data?.session.id,
    userId: data.user.id!,
    email: data.user.email!,
    name: data.user.name!,
    role: data.user.role!,
    image: data?.user.image,
    token: data.session.token!,
    expiresAt: data.session.expiresAt!,
    activeOrgId: data?.session.activeOrganizationId,
    isRoleOrg: data?.member?.role ?? 1,
  };
}

type SessionUser = NonNullable<ReturnType<typeof sessionDto>>;

interface AuthContextType {
  session: SessionUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  logOut: () => Promise<void>;
  verifySessionInOrganization: () => Promise<boolean>;
}

export const AuthContext = createContext<AuthContextType | undefined>(
  undefined,
);

export function useAuthState(): AuthContextType {
  const router = useRouter();

  const [s, setSession] = useState<SessionUser | null>(null);
  const { data, isPending } = authClient.useSession();

  // Synchronisation de la session avec authClient
  useEffect(() => {
    if (isPending) return;

    const filteredData = sessionDto(data as SessionServer | null | undefined);
    setSession(filteredData);

    console.log("session provider: ", data);
  }, [data, isPending]);

  /**
   * Vérifie le rôle actif de l'utilisateur dans l'organisation courante.
   * Si une organisation est présente dans la session et qu'un rôle est retourné
   * par l'API, met à jour la session uniquement si le rôle diffère de celui
   * déjà stocké (évite des mises à jour inutiles).
   */
  const verifySessionInOrganization = useCallback(async () => {
    if (!s?.activeOrgId) return false;
    try {
      const { data, error } =
        await authClient.organization.getActiveMemberRole();

      if (error || !data) return false;

      console.log("verifyRole: ", data);

      const newRole = data.role;

      setSession((currentSession) => {
        if (!currentSession) return currentSession;

        if (currentSession.activeOrgId !== s.activeOrgId) {
          return currentSession;
        }

        if (currentSession.isRoleOrg === newRole) {
          return currentSession;
        }

        return {
          ...currentSession,
          isRoleOrg: newRole,
        };
      });

      return true;
    } catch (error) {
      console.error(
        "Erreur lors de la vérification du role organisationnel: ",
        error,
      );
      return false;
    }
  }, [s?.activeOrgId]);

  // verify if user has member role
  useEffect(() => {
    if (!s?.activeOrgId) return;
    verifySessionInOrganization();
  }, [s?.activeOrgId, verifySessionInOrganization]);
  /*useEffect(() => {
    // Role
    if (!s) return;
    async function run() {
      const permission = hasClientPermission(
        s?.role as Exclude<Role, "OWNER">,
        "user",
        "delete",
      );
      if (!permission) {
        throw new APIError("BAD_REQUEST", {
          message: "You don't actually have the correct role",
        });
      }
      setIsAdmin(permission);
    }
    if (s.role === Role.SUPER_ADMIN) {
      run();
    }
  }, [s?.sessionId]);*/

  const logOut = useCallback(async () => {
    try {
      await authClient.signOut();
      setSession(null);
      router.push("/auth/signin");
      router.refresh();
    } catch (error) {
      console.log("Erreur lors de la déconnexion: ", error);
    }
  }, [router]);

  const value = useMemo(
    () => ({
      session: s,
      isLoading: isPending,
      isAuthenticated: !!s,
      logOut,
      verifySessionInOrganization,
    }),
    [s, isPending, logOut, verifySessionInOrganization],
  );

  return value;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const authState = useAuthState();
  return (
    <AuthContext.Provider value={authState}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) {
    throw new Error("useAuth must be used within an AuthProvider");
  }

  return auth;
}
