
import { supabase } from "../../../lib/supabaseClient";

// =====================================================
// TYPES
// =====================================================

export type VolunteerApplicationStatus =
  | "pending"
  | "reviewing"
  | "accepted"
  | "rejected";

export interface AdminVolunteerApplication {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  location: string;
  education: string | null;
  specialty: string | null;
  participation_type: string;
  selected_teams: string[];
  project_interest: string | null;
  skills: string;
  experience: string | null;
  portfolio: string | null;
  motivation: string;
  availability: string | null;
  status: VolunteerApplicationStatus;
  created_at: string;
}

// =====================================================
// API BASE
// =====================================================

const API_BASE_URL =
  `${import.meta.env.VITE_API_URL}/api/admin`;

// =====================================================
// ACCESS TOKEN
// =====================================================

async function getAccessToken(): Promise<string> {
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  if (error) {
    throw error;
  }

  if (!session?.access_token) {
    throw new Error("Authentication required");
  }

  return session.access_token;
}

// =====================================================
// ADMIN REQUEST
// =====================================================

async function adminRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = await getAccessToken();

  const response = await fetch(
    `${API_BASE_URL}${endpoint}`,
    {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...(options.headers ?? {}),
      },
    }
  );

  let result: {
    success?: boolean;
    data?: T;
    message?: string;
    error?: string;
  } | null = null;

  try {
    result = await response.json();
  } catch {
    result = null;
  }

  if (!response.ok) {
    throw new Error(
      result?.message ??
        result?.error ??
        `Request failed (${response.status})`
    );
  }

  if (!result?.success) {
    throw new Error(
      result?.message ?? "Admin request failed"
    );
  }

  return result.data as T;
}

// =====================================================
// GET VOLUNTEER APPLICATIONS
// =====================================================

export async function getAdminVolunteerApplications(
  status?: VolunteerApplicationStatus | "all"
): Promise<AdminVolunteerApplication[]> {
  const query =
    status && status !== "all"
      ? `?status=${encodeURIComponent(status)}`
      : "";

  return adminRequest<AdminVolunteerApplication[]>(
    `/volunteer-applications${query}`
  );
}

// =====================================================
// UPDATE APPLICATION STATUS
// =====================================================

export async function updateAdminVolunteerApplicationStatus(
  applicationId: string,
  status: VolunteerApplicationStatus
): Promise<AdminVolunteerApplication> {
  if (!applicationId?.trim()) {
    throw new Error("Application ID is required");
  }

  return adminRequest<AdminVolunteerApplication>(
    `/volunteer-applications/${encodeURIComponent(
      applicationId.trim()
    )}/status`,
    {
      method: "PUT",
      body: JSON.stringify({ status }),
    }
  );
}

// =====================================================
// ISSUE VOLUNTEER INVITATION
// =====================================================

export async function issueAdminVolunteerInvitation(
  applicationId: string
): Promise<void> {
  if (!applicationId?.trim()) {
    throw new Error("Application ID is required");
  }

  await adminRequest<unknown>(
    `/volunteer-applications/${encodeURIComponent(
      applicationId.trim()
    )}/invitation`,
    {
      method: "POST",
    }
  );
}
