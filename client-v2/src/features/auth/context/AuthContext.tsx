
import {
  useEffect,
  useState,
} from "react";

import type { ReactNode } from "react";

import { supabase } from "../../../lib/supabaseClient";

import {
  AuthContext,
} from "./AuthContextValue";

import type {
  Profile,
} from "./AuthContextValue";

export type {
  Profile,
  AuthContextType,
} from "./AuthContextValue";

interface Props {
  children: ReactNode;
}

export function AuthProvider({
  children,
}: Props) {
  const [user, setUser] =
    useState<import("@supabase/supabase-js").User | null>(null);

  const [profile, setProfile] =
    useState<Profile | null>(null);

  const [loading, setLoading] =
    useState(true);

  // =====================================================
  // تحميل Profile
  // =====================================================

  async function loadProfile(userId: string) {
    const {
      data,
      error,
    } = await supabase
      .from("profiles")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();

    if (error) {
      console.error(
        "Profile loading error:",
        error.message
      );

      setProfile(null);

      return null;
    }

    const nextProfile =
      data as Profile | null;

    setProfile(nextProfile);

    return nextProfile;
  }

  // =====================================================
  // إعادة تحميل Profile
  // =====================================================

  async function reloadProfile() {
    if (!user) {
      setProfile(null);
      return;
    }

    await loadProfile(user.id);
  }

  // =====================================================
  // تهيئة المصادقة
  // =====================================================

  useEffect(() => {
    let mounted = true;

    async function initializeAuth() {
      try {
        const {
          data: {
            user: authenticatedUser,
          },
          error,
        } = await supabase.auth.getUser();

        if (!mounted) {
          return;
        }

        if (
          error ||
          !authenticatedUser
        ) {
          setUser(null);
          setProfile(null);
          return;
        }

        setUser(authenticatedUser);

        await loadProfile(
          authenticatedUser.id
        );
      } catch (error) {
        console.error(
          "Auth initialization error:",
          error
        );

        if (mounted) {
          setUser(null);
          setProfile(null);
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    void initializeAuth();

    // ===================================================
    // مراقبة تغييرات Auth
    // ===================================================

    const {
      data: {
        subscription,
      },
    } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (!mounted) {
          return;
        }

        const currentUser =
          session?.user ?? null;

        if (
          event === "SIGNED_OUT" ||
          !currentUser
        ) {
          setUser(null);
          setProfile(null);
          setLoading(false);

          return;
        }

        setUser(currentUser);

        setTimeout(() => {
          if (!mounted) {
            return;
          }

          void (async () => {
            try {
              setLoading(true);

              const {
                data: {
                  user: verifiedUser,
                },
                error: verificationError,
              } = await supabase.auth.getUser();

              if (
                verificationError ||
                !verifiedUser ||
                verifiedUser.id !== currentUser.id
              ) {
                if (mounted) {
                  setUser(null);
                  setProfile(null);
                }

                return;
              }

              setUser(verifiedUser);

              await loadProfile(
                verifiedUser.id
              );
            } catch (error) {
              console.error(
                "Profile loading after auth change error:",
                error
              );

              if (mounted) {
                setProfile(null);
              }
            } finally {
              if (mounted) {
                setLoading(false);
              }
            }
          })();
        }, 0);
      }
    );

    // ===================================================
    // Cleanup
    // ===================================================

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // =====================================================
  // مزامنة Profile عند تحديثه من مصادر أخرى
  // =====================================================

  useEffect(() => {
    const userId = user?.id;

    if (!userId) {
      return;
    }

    let mounted = true;

    const channel = supabase
      .channel(`profile-sync-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "profiles",
          filter: `user_id=eq.${userId}`,
        },
        async () => {
          if (mounted) {
            await loadProfile(userId);
          }
        }
      )
      .subscribe();

    return () => {
      mounted = false;
      void supabase.removeChannel(channel);
    };
  }, [user?.id]);

  // =====================================================
  // تسجيل الخروج
  // =====================================================

  async function signOut() {
    const {
      error,
    } = await supabase.auth.signOut();

    if (error) {
      console.error(
        "Sign out error:",
        error.message
      );

      throw new Error(
        error.message
      );
    }

    setUser(null);
    setProfile(null);
    setLoading(false);
  }

  // =====================================================
  // Provider
  // =====================================================

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        signOut,
        reloadProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
