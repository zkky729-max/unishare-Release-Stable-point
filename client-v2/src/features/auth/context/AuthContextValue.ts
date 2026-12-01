
import { createContext } from "react";
import type { User } from "@supabase/supabase-js";
import type { UserRole } from "../../../types/roles";

export interface Profile {
  id: string;
  user_id: string;

  full_name: string | null;
  username: string | null;

  avatar_url: string | null;

  bio: string | null;
  age: number | null;

  faculty_id: string | null;
  specialty_id: string | null;
  level_id: string | null;
  semester_id: string | null;
  module_id: string | null;

  role: UserRole;

  created_at: string;
}

export interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  loading: boolean;

  signOut: () => Promise<void>;
  reloadProfile: () => Promise<void>;
}

export const AuthContext =
  createContext<AuthContextType | undefined>(undefined);
