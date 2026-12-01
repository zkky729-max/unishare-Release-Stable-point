-- Database-backed 24-hour deduplication for volunteer confirmation emails.
-- Review the existing Supabase schema before running this migration.
-- This file is intentionally NOT executed by the application.

CREATE TABLE IF NOT EXISTS public.volunteer_confirmation_email_limits (
  email text PRIMARY KEY,
  application_id uuid NOT NULL,
  last_attempt_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'sending'
    CHECK (status IN ('sending', 'sent', 'failed')),
  resend_id text
);

CREATE INDEX IF NOT EXISTS volunteer_confirmation_email_attempt_idx
  ON public.volunteer_confirmation_email_limits (last_attempt_at DESC);

ALTER TABLE public.volunteer_confirmation_email_limits
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.volunteer_confirmation_email_limits
  FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.claim_volunteer_confirmation_email(
  p_email text,
  p_application_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  normalized_email text := lower(trim(p_email));
  claimed boolean := false;
BEGIN
  IF normalized_email = '' OR length(normalized_email) > 254 THEN
    RAISE EXCEPTION 'INVALID_EMAIL';
  END IF;

  PERFORM pg_advisory_xact_lock(
    hashtextextended('unishare:volunteer-confirmation:' || normalized_email, 0)
  );

  INSERT INTO public.volunteer_confirmation_email_limits (
    email,
    application_id,
    last_attempt_at,
    status,
    resend_id
  )
  VALUES (
    normalized_email,
    p_application_id,
    now(),
    'sending',
    NULL
  )
  ON CONFLICT (email) DO UPDATE
    SET application_id = EXCLUDED.application_id,
        last_attempt_at = now(),
        status = 'sending',
        resend_id = NULL
    WHERE public.volunteer_confirmation_email_limits.last_attempt_at
      <= now() - interval '24 hours'
  RETURNING true INTO claimed;

  RETURN coalesce(claimed, false);
END;
$$;

CREATE OR REPLACE FUNCTION public.finish_volunteer_confirmation_email(
  p_email text,
  p_application_id uuid,
  p_status text,
  p_resend_id text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_status NOT IN ('sent', 'failed') THEN
    RAISE EXCEPTION 'INVALID_EMAIL_STATUS';
  END IF;

  UPDATE public.volunteer_confirmation_email_limits
    SET status = p_status,
        resend_id = p_resend_id
    WHERE email = lower(trim(p_email))
      AND application_id = p_application_id;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_volunteer_confirmation_email(text, uuid)
  FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.finish_volunteer_confirmation_email(text, uuid, text, text)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.claim_volunteer_confirmation_email(text, uuid)
  TO service_role;

GRANT EXECUTE ON FUNCTION public.finish_volunteer_confirmation_email(text, uuid, text, text)
  TO service_role;
