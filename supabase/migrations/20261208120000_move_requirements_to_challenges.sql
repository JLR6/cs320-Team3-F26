-- Moves the weekly targets (required Easy/Medium/Hard counts, reward and punishment) off
-- public.families and onto public.challenges, adds points to challenges, and adds a
-- standings function that scores each family member for a challenge.
--
-- Why: a family used to have ONE fixed target. Now each weekly challenge (which already
-- belongs to a family through challenges.family_id) carries its own target, reward and
-- punishment, so they no longer belong on the family.
--
-- Steps:
--   1. Points per difficulty on challenges (how much each solved problem is worth).
--   2. Copy each family's existing target into a challenge for the current week, so no
--      data is lost when the family columns are dropped.
--   3. create_family no longer takes the target columns.
--   4. Drop the old columns from public.families.
--   5. get_challenge_standings(challenge_id): points and reward/punishment per member.
--
-- Error codes (same meaning as in 20261029120000_family_endpoints.sql):
--   28000  not logged in                                   -> 401
--   LMF02  challenge not found (or you're not a member)    -> 404

------------------------------------------------------------------------------------------
-- 1. Points per difficulty
------------------------------------------------------------------------------------------
-- A solved Easy is worth points_easy, and so on. Defaults follow LeetCode's difficulty
-- order (1 / 2 / 3); the owner or an admin can change them per challenge.
ALTER TABLE public.challenges
    ADD COLUMN points_easy INT NOT NULL DEFAULT 1,
    ADD COLUMN points_medium INT NOT NULL DEFAULT 2,
    ADD COLUMN points_hard INT NOT NULL DEFAULT 3,
    ADD CONSTRAINT challenges_valid_points CHECK (
        points_easy BETWEEN 0 AND 100 AND points_medium BETWEEN 0 AND 100 AND points_hard BETWEEN 0 AND 100
    );

-- The challenges migration only lets members update specific columns; add the new ones.
GRANT UPDATE (points_easy, points_medium, points_hard) ON public.challenges TO authenticated;

------------------------------------------------------------------------------------------
-- 2. Copy each family's target into a challenge for the current week
------------------------------------------------------------------------------------------
-- Only families that actually set something get a challenge, and only if they don't
-- already have one covering today. The week runs Monday -> Sunday, like the frontend.
-- Families allowed counts up to 1000 but challenges allow 100, so counts are capped.
-- created_by is the family owner (auth.uid() is empty while a migration runs).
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

------------------------------------------------------------------------------------------
-- 3. create_family takes just the name now
------------------------------------------------------------------------------------------
-- Same rules as before (logged in, at most 5 families, creator becomes owner and member);
-- the target is set on each challenge instead.
DROP FUNCTION public.create_family(varchar, int, int, int, text, text);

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
-- 4. Drop the old target columns from families
------------------------------------------------------------------------------------------
-- (Done after step 3 because the old create_family's return type included them.)
ALTER TABLE public.families
    DROP COLUMN required_easy,
    DROP COLUMN required_medium,
    DROP COLUMN required_hard,
    DROP COLUMN reward_decription,
    DROP COLUMN punishment_decription;

------------------------------------------------------------------------------------------
-- 5. Standings for one challenge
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
