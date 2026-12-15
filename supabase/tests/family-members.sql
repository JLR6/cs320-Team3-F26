-- Roster/leaderboard regression test. Use the ROOT migration tree on a disposable DB:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/family-members.sql
-- Run as postgres; fixtures and test updates are rolled back.
BEGIN;

INSERT INTO auth.users (id) VALUES
    ('f1000001-0000-4000-8000-000000000001'),
    ('f1000001-0000-4000-8000-000000000002'),
    ('f1000001-0000-4000-8000-000000000003'),
    ('f1000001-0000-4000-8000-000000000004');

INSERT INTO public.users (user_id, username, email) VALUES
    ('f1000001-0000-4000-8000-000000000001', 'Roster owner', 'roster-owner@example.test'),
    ('f1000001-0000-4000-8000-000000000002', 'Roster admin', 'roster-admin@example.test'),
    ('f1000001-0000-4000-8000-000000000003', 'Roster member', 'roster-member@example.test'),
    ('f1000001-0000-4000-8000-000000000004', 'Roster outsider', 'roster-outsider@example.test');

INSERT INTO public.families (id, name) VALUES
    ('f1000002-0000-4000-8000-000000000001', 'Roster test family'),
    ('f1000002-0000-4000-8000-000000000002', 'Private other family');

INSERT INTO public.user_families (user_id, family_id, completed_easy, completed_medium, completed_hard) VALUES
    ('f1000001-0000-4000-8000-000000000001', 'f1000002-0000-4000-8000-000000000001', 0, 0, 0),
    ('f1000001-0000-4000-8000-000000000002', 'f1000002-0000-4000-8000-000000000001', 0, 0, 0),
    ('f1000001-0000-4000-8000-000000000003', 'f1000002-0000-4000-8000-000000000001', 0, 0, 0),
    ('f1000001-0000-4000-8000-000000000004', 'f1000002-0000-4000-8000-000000000002', 0, 0, 0);

INSERT INTO public.family_owners (family_id, user_id) VALUES
    ('f1000002-0000-4000-8000-000000000001', 'f1000001-0000-4000-8000-000000000001'),
    ('f1000002-0000-4000-8000-000000000002', 'f1000001-0000-4000-8000-000000000004');

INSERT INTO public.family_admins (family_id, user_id) VALUES
    ('f1000002-0000-4000-8000-000000000001', 'f1000001-0000-4000-8000-000000000002');

SET LOCAL ROLE authenticated;

-- The backend's /families/:id/members query runs as the caller. Every role must
-- receive the full roster, including zero-score members, without seeing other families.
DO $$
DECLARE
    v_user uuid;
    v_roster uuid[];
    v_expected uuid[] := ARRAY[
        'f1000001-0000-4000-8000-000000000001'::uuid,
        'f1000001-0000-4000-8000-000000000002'::uuid,
        'f1000001-0000-4000-8000-000000000003'::uuid
    ];
BEGIN
    FOREACH v_user IN ARRAY v_expected LOOP
        PERFORM set_config('request.jwt.claim.sub', v_user::text, true);
        SELECT array_agg(user_id ORDER BY user_id) INTO v_roster
        FROM public.user_families
        WHERE family_id = 'f1000002-0000-4000-8000-000000000001';
        IF v_roster IS DISTINCT FROM v_expected THEN
            RAISE EXCEPTION 'Roster query as % returned % member(s), expected 3: %',
                v_user, COALESCE(cardinality(v_roster), 0), v_roster;
        END IF;
        IF EXISTS (
            SELECT 1 FROM public.user_families
            WHERE family_id = 'f1000002-0000-4000-8000-000000000002'
        ) THEN
            RAISE EXCEPTION 'A member could read another family roster';
        END IF;
        IF (SELECT count(*) FROM public.user_families m JOIN public.users u USING (user_id)
            WHERE m.family_id = 'f1000002-0000-4000-8000-000000000001') <> 3 THEN
            RAISE EXCEPTION 'Roster profile lookup omitted members';
        END IF;
        -- The user's own-membership endpoint still filters by user_id.
        IF (SELECT count(*) FROM public.user_families WHERE user_id = auth.uid()) <> 1 THEN
            RAISE EXCEPTION 'Own-membership query changed';
        END IF;
    END LOOP;
END $$;

SELECT set_config('request.jwt.claim.sub', 'f1000001-0000-4000-8000-000000000001', true);
DO $$
DECLARE
    v_changed int;
BEGIN
    UPDATE public.user_families SET completed_easy = 99
    WHERE family_id = 'f1000002-0000-4000-8000-000000000001'
      AND user_id = 'f1000001-0000-4000-8000-000000000002';
    GET DIAGNOSTICS v_changed = ROW_COUNT;
    IF v_changed <> 0 THEN
        RAISE EXCEPTION 'Roster read access allowed updating another member';
    END IF;

    UPDATE public.user_families SET completed_easy = 1
    WHERE family_id = 'f1000002-0000-4000-8000-000000000001' AND user_id = auth.uid();
    GET DIAGNOSTICS v_changed = ROW_COUNT;
    IF v_changed <> 1 THEN
        RAISE EXCEPTION 'Own-progress update stopped working';
    END IF;

    DELETE FROM public.user_families
    WHERE family_id = 'f1000002-0000-4000-8000-000000000001' AND user_id = auth.uid();
    GET DIAGNOSTICS v_changed = ROW_COUNT;
    IF v_changed <> 0 THEN
        RAISE EXCEPTION 'Owner was allowed to leave without transferring ownership';
    END IF;
END $$;

SELECT set_config('request.jwt.claim.sub', 'f1000001-0000-4000-8000-000000000004', true);
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM public.user_families
               WHERE family_id = 'f1000002-0000-4000-8000-000000000001') THEN
        RAISE EXCEPTION 'An outsider could read the family roster';
    END IF;
END $$;

-- A member who leaves immediately loses roster access.
SELECT set_config('request.jwt.claim.sub', 'f1000001-0000-4000-8000-000000000003', true);
DO $$
DECLARE
    v_changed int;
BEGIN
    DELETE FROM public.user_families
    WHERE family_id = 'f1000002-0000-4000-8000-000000000001' AND user_id = auth.uid();
    GET DIAGNOSTICS v_changed = ROW_COUNT;
    IF v_changed <> 1 THEN
        RAISE EXCEPTION 'A regular member could not leave';
    END IF;
    IF EXISTS (SELECT 1 FROM public.user_families
               WHERE family_id = 'f1000002-0000-4000-8000-000000000001') THEN
        RAISE EXCEPTION 'A former member retained roster access';
    END IF;
END $$;

RESET ROLE;
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claim.sub', '', true);
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM public.user_families) THEN
        RAISE EXCEPTION 'Anonymous users could read family memberships';
    END IF;
END $$;

ROLLBACK;
