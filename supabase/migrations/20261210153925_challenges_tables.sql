-- Combined migration: create challenges and move family requirements to challenges.
-- Requires the earlier family endpoints migration and its dependent tables/functions.
-- Safe to rerun on the original schema, the challenges-only schema, or the final schema.
-- Existing data is retained except for the intended removal of legacy family target columns.
-- Legacy backfill behavior (including count caps and existing-challenge exclusion) is preserved.

BEGIN;

-- Weekly challenges for families (backend/modules/challenges).
--
-- A challenge belongs to one family and lasts at most a week. It sets how many Easy /
-- Medium / Hard problems each member should solve, a reward and a punishment, and an
-- ordered list of specific problems (problem_order) to work through.
--
-- Who can do what (uses helpers from 20261029120000_family_endpoints.sql):
--   - family members can see their family's challenges
--   - the family owner and admins can create, edit and delete them
--
-- Custom error codes raised below (the backend maps these to HTTP status codes):
--   LMF08  a problem in problem_order isn't in public.problems   -> 400
--   LMF09  problem_order lists the same problem twice            -> 400
-- Postgres raises by itself:
--   23514  a CHECK rule failed (dates, counts, nulls in the list) -> 400
--   42501  RLS refused the change (not the owner or an admin)    -> 403

CREATE TABLE IF NOT EXISTS public.challenges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    -- Deleting a family deletes its challenges too.
    family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,

    -- How many problems of each difficulty each member should solve this week.
    required_easy INT NOT NULL DEFAULT 0,
    required_medium INT NOT NULL DEFAULT 0,
    required_hard INT NOT NULL DEFAULT 0,

    points_easy INT NOT NULL DEFAULT 1,
    points_medium INT NOT NULL DEFAULT 2,
    points_hard INT NOT NULL DEFAULT 3,

    start_date DATE NOT NULL,
    end_date DATE NOT NULL,

    punishment_description TEXT NOT NULL DEFAULT '',
    reward_description TEXT NOT NULL DEFAULT '',

    -- LeetCode problem numbers (public.problems.problem_number) in the order to solve them.
    -- Postgres can't put a foreign key on array elements, so the trigger below checks them.
    problem_order INT[] NOT NULL DEFAULT '{}',

    created_by UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    -- Weekly: ends on or after it starts, and lasts at most 7 days (Mon..Sun = 6 days apart).
    CONSTRAINT challenges_valid_points CHECK (
        points_easy BETWEEN 0 AND 100 AND points_medium BETWEEN 0 AND 100 AND points_hard BETWEEN 0 AND 100
    ),
    CONSTRAINT challenges_valid_dates CHECK (end_date >= start_date AND end_date - start_date <= 6),
    CONSTRAINT challenges_valid_required_counts CHECK (
        required_easy BETWEEN 0 AND 100 AND required_medium BETWEEN 0 AND 100 AND required_hard BETWEEN 0 AND 100
    ),
    CONSTRAINT challenges_problem_order_no_nulls CHECK (array_position(problem_order, NULL) IS NULL),
    CONSTRAINT challenges_problem_order_max_length CHECK (cardinality(problem_order) <= 50)
);

-- Upgrade databases where the original challenges migration already ran.
ALTER TABLE public.challenges
    ADD COLUMN IF NOT EXISTS points_easy INT NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS points_medium INT NOT NULL DEFAULT 2,
    ADD COLUMN IF NOT EXISTS points_hard INT NOT NULL DEFAULT 3;

DO $migration$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_catalog.pg_constraint
        WHERE conrelid = 'public.challenges'::regclass
          AND conname = 'challenges_valid_points'
    ) THEN
        ALTER TABLE public.challenges ADD CONSTRAINT challenges_valid_points CHECK (
            points_easy BETWEEN 0 AND 100 AND points_medium BETWEEN 0 AND 100 AND points_hard BETWEEN 0 AND 100
        );
    END IF;
END;
$migration$;

-- Listing a family's challenges newest first.
CREATE INDEX IF NOT EXISTS challenges_family_start_date_idx ON public.challenges (family_id, start_date DESC);

------------------------------------------------------------------------------------------
-- problem_order checks: every problem exists, and none is listed twice
------------------------------------------------------------------------------------------
-- Runs before every insert, and before updates that change problem_order.
-- Problems are publicly readable, so this can run as the logged-in user.
CREATE OR REPLACE FUNCTION public.check_challenge_problem_order()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
    v_missing int;
BEGIN
    IF cardinality(NEW.problem_order) <> (SELECT count(DISTINCT p) FROM unnest(NEW.problem_order) AS p) THEN
        RAISE EXCEPTION 'problem_order lists the same problem more than once' USING ERRCODE = 'LMF09';
    END IF;

    SELECT p INTO v_missing
    FROM unnest(NEW.problem_order) AS p
    WHERE NOT EXISTS (SELECT 1 FROM public.problems WHERE problem_number = p)
    LIMIT 1;

    IF v_missing IS NOT NULL THEN
        RAISE EXCEPTION 'Problem % is not in the problems table', v_missing USING ERRCODE = 'LMF08';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS check_challenge_problem_order ON public.challenges;
CREATE TRIGGER check_challenge_problem_order
    BEFORE INSERT OR UPDATE OF problem_order ON public.challenges
    FOR EACH ROW EXECUTE FUNCTION public.check_challenge_problem_order();

------------------------------------------------------------------------------------------
-- Row Level Security
------------------------------------------------------------------------------------------
ALTER TABLE public.challenges ENABLE ROW LEVEL SECURITY;

-- Every policy is limited to logged-in users (TO authenticated). The family helper
-- functions can only be run by authenticated (EXECUTE is revoked from anon in
-- 20261029120000_family_endpoints.sql), so a policy without a role would make logged-out
-- requests fail with "permission denied for function" instead of simply seeing nothing.
-- Logged-out users also get no table privileges at all.
REVOKE ALL ON public.challenges FROM anon;

DROP POLICY IF EXISTS "Family members can see challenges" ON public.challenges;
CREATE POLICY "Family members can see challenges" ON public.challenges FOR SELECT
    TO authenticated
    USING (public.is_family_member(family_id));

-- created_by must be the person creating it, so nobody can create one "as" someone else.
DROP POLICY IF EXISTS "Owner and admins can create challenges" ON public.challenges;
CREATE POLICY "Owner and admins can create challenges" ON public.challenges FOR INSERT
    TO authenticated
    WITH CHECK (public.is_family_manager(family_id) AND created_by = auth.uid());

DROP POLICY IF EXISTS "Owner and admins can update challenges" ON public.challenges;
CREATE POLICY "Owner and admins can update challenges" ON public.challenges FOR UPDATE
    TO authenticated
    USING (public.is_family_manager(family_id))
    WITH CHECK (public.is_family_manager(family_id));

DROP POLICY IF EXISTS "Owner and admins can delete challenges" ON public.challenges;
CREATE POLICY "Owner and admins can delete challenges" ON public.challenges FOR DELETE
    TO authenticated
    USING (public.is_family_manager(family_id));

-- A challenge can't be moved to another family, and its creator can't be changed.
REVOKE UPDATE ON public.challenges FROM authenticated;
GRANT UPDATE (
    required_easy, required_medium, required_hard, start_date, end_date,
    punishment_description, reward_description, problem_order, updated_at,
    points_easy, points_medium, points_hard
) ON public.challenges TO authenticated;


------------------------------------------------------------------------------------------
-- Migrate legacy family targets each family's target into a challenge for the current week
------------------------------------------------------------------------------------------
-- Only families that actually set something get a challenge, and only if they don't
-- already have one covering today. The week runs Monday -> Sunday, like the frontend.
-- Families allowed counts up to 1000 but challenges allow 100, so counts are capped.
-- created_by is the family owner (auth.uid() is empty while a migration runs).
-- Skip the backfill if the legacy columns have already been removed.
-- Fail safely on an unexpected partial legacy schema instead of discarding data.
DO $migration$
DECLARE
    legacy_column_count integer;
BEGIN
    SELECT count(*) INTO legacy_column_count
    FROM pg_catalog.pg_attribute
    WHERE attrelid = 'public.families'::regclass
      AND attnum > 0 AND NOT attisdropped
      AND attname IN ('required_easy', 'required_medium', 'required_hard',
                      'reward_decription', 'punishment_decription');

    IF legacy_column_count = 5 THEN
        INSERT INTO public.challenges (
            family_id, required_easy, required_medium, required_hard,
            start_date, end_date, reward_description, punishment_description, created_by
        )
        SELECT
            f.id,
            LEAST(f.required_easy, 100),
            LEAST(f.required_medium, 100),
            LEAST(f.required_hard, 100),
            date_trunc('week', CURRENT_DATE)::date,
            date_trunc('week', CURRENT_DATE)::date + 6,
            COALESCE(f.reward_decription, ''),
            COALESCE(f.punishment_decription, ''),
            o.user_id
        FROM public.families f
        JOIN public.family_owners o ON o.family_id = f.id
        WHERE (f.required_easy + f.required_medium + f.required_hard > 0
               OR COALESCE(f.reward_decription, '') <> ''
               OR COALESCE(f.punishment_decription, '') <> '')
          AND NOT EXISTS (
              SELECT 1 FROM public.challenges c
              WHERE c.family_id = f.id AND CURRENT_DATE BETWEEN c.start_date AND c.end_date
          );
    ELSIF legacy_column_count <> 0 THEN
        RAISE EXCEPTION 'Partial legacy family target schema; inspect before migrating to avoid data loss';
    END IF;
END;
$migration$;

------------------------------------------------------------------------------------------
-- create_family takes just the name now
------------------------------------------------------------------------------------------
-- Same rules as before (logged in, at most 5 families, creator becomes owner and member);
-- the target is set on each challenge instead.
DROP FUNCTION IF EXISTS public.create_family(varchar, int, int, int, text, text);

CREATE OR REPLACE FUNCTION public.create_family(p_name varchar)
RETURNS public.families
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
    v_user uuid := auth.uid();
    v_family public.families;
BEGIN
    IF v_user IS NULL THEN
        RAISE EXCEPTION 'You must be logged in' USING ERRCODE = '28000';
    END IF;

    -- Serialize this user's create requests so two at once can't both pass the limit check.
    PERFORM pg_advisory_xact_lock(hashtext(v_user::text));

    -- Spec: users can belong to at most 5 families (owning one counts as belonging).
    IF (SELECT count(*) FROM public.user_families WHERE user_id = v_user) >= 5 THEN
        RAISE EXCEPTION 'You can belong to at most 5 families' USING ERRCODE = 'LMF01';
    END IF;

    INSERT INTO public.families (name) VALUES (p_name) RETURNING * INTO v_family;

    INSERT INTO public.family_owners (family_id, user_id) VALUES (v_family.id, v_user);
    INSERT INTO public.user_families (user_id, family_id, completed_easy, completed_medium, completed_hard)
    VALUES (v_user, v_family.id, 0, 0, 0);

    RETURN v_family;
END;
$$;

REVOKE ALL ON FUNCTION public.create_family(varchar) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_family(varchar) TO authenticated;

------------------------------------------------------------------------------------------
-- Drop the old target columns from families
------------------------------------------------------------------------------------------
-- Done after replacing the old create_family signature.
ALTER TABLE public.families
    DROP COLUMN IF EXISTS required_easy,
    DROP COLUMN IF EXISTS required_medium,
    DROP COLUMN IF EXISTS required_hard,
    DROP COLUMN IF EXISTS reward_decription,
    DROP COLUMN IF EXISTS punishment_decription;

------------------------------------------------------------------------------------------
-- Standings for one challenge
------------------------------------------------------------------------------------------
-- One row per family member, best first. A problem counts if the member marked it solved
-- (user_problems.submission_state) during the challenge's dates. Points use the
-- challenge's points_easy / points_medium / points_hard.
--
-- status:
--   completed    met every required count -> gets the reward
--   in_progress  hasn't met them yet, but the challenge hasn't ended
--   failed       the challenge ended without meeting them -> gets the punishment
--
-- SECURITY DEFINER so it can read every member's progress, but it first checks that the
-- caller is a member of the challenge's family (404 otherwise, so it can't be used to
-- discover other families' challenges).
CREATE OR REPLACE FUNCTION public.get_challenge_standings(p_challenge_id uuid)
RETURNS TABLE (
    user_id uuid,
    solved_easy int,
    solved_medium int,
    solved_hard int,
    points int,
    rank int,
    status text,
    outcome text
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
    v_user uuid := auth.uid();
    v_challenge public.challenges;
BEGIN
    IF v_user IS NULL THEN
        RAISE EXCEPTION 'You must be logged in' USING ERRCODE = '28000';
    END IF;

    SELECT * INTO v_challenge FROM public.challenges WHERE id = p_challenge_id;
    IF NOT FOUND OR NOT public.is_family_member(v_challenge.family_id, v_user) THEN
        RAISE EXCEPTION 'Challenge not found' USING ERRCODE = 'LMF02';
    END IF;

    RETURN QUERY
    WITH solved AS (
        -- Each member's solved problems during the challenge, counted by difficulty.
        SELECT
            uf.user_id AS member_id,
            count(*) FILTER (WHERE lower(p.problem_difficulty) = 'easy')::int   AS easy,
            count(*) FILTER (WHERE lower(p.problem_difficulty) = 'medium')::int AS medium,
            count(*) FILTER (WHERE lower(p.problem_difficulty) = 'hard')::int   AS hard
        FROM public.user_families uf
        LEFT JOIN public.user_problems up
            ON up.user_id = uf.user_id
           AND up.submission_state IS TRUE
           AND COALESCE(up.updated_at, up.created_at)::date
               BETWEEN v_challenge.start_date AND v_challenge.end_date
        LEFT JOIN public.problems p ON p.problem_number = up.problem_number
        WHERE uf.family_id = v_challenge.family_id
        GROUP BY uf.user_id
    ),
    scored AS (
        SELECT
            s.member_id, s.easy, s.medium, s.hard,
            (s.easy * v_challenge.points_easy
             + s.medium * v_challenge.points_medium
             + s.hard * v_challenge.points_hard)::int AS pts,
            (s.easy >= v_challenge.required_easy
             AND s.medium >= v_challenge.required_medium
             AND s.hard >= v_challenge.required_hard) AS met
        FROM solved s
    )
    SELECT
        sc.member_id, sc.easy, sc.medium, sc.hard, sc.pts,
        -- Ties share a rank (1, 2, 2, 4), like the leaderboard UI.
        (rank() OVER (ORDER BY sc.pts DESC))::int,
        CASE
            WHEN sc.met THEN 'completed'
            WHEN CURRENT_DATE > v_challenge.end_date THEN 'failed'
            ELSE 'in_progress'
        END,
        CASE
            WHEN sc.met THEN v_challenge.reward_description
            WHEN CURRENT_DATE > v_challenge.end_date THEN v_challenge.punishment_description
            ELSE NULL
        END
    FROM scored sc
    ORDER BY sc.pts DESC, sc.member_id;
END;
$$;

REVOKE ALL ON FUNCTION public.get_challenge_standings(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_challenge_standings(uuid) TO authenticated;

COMMIT;
