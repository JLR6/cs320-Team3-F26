-- Seed every public application table EXCEPT public.problems.
-- Requires the ROOT supabase/migrations tree through 20261213000000 and an
-- existing problems catalog matching problems_rows.csv (4,100 exported rows).
-- The 12 problem numbers used below were verified against that CSV.
-- This script only READS public.problems; it does not import the CSV.
--
-- Run AFTER loading the catalog, as postgres in the Supabase SQL editor, or:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/seeds/with_existing_problems.sql
-- Kept outside the automatic db-reset seed path because problems must exist first.
--
-- Sign in as alice.seed@example.test, ben.seed@example.test, cara.seed@example.test,
-- diego.seed@example.test, emma.seed@example.test, or finn.seed@example.test.
-- Shared DEVELOPMENT-ONLY password: LocalSeedPassword123!
-- Alice owns Algorithm Avengers; Diego owns Graph Explorers.
-- Stable UUIDs match the earlier seed fixtures. Reruns insert missing rows and
-- preserve existing rows, including account passwords and challenge dates.
-- New fixtures use the execution week and previous week for challenge standings.
-- Profile pictures/audio paths are NULL because this script uploads no media.
-- Supabase-managed session, audit, and storage-object tables are not seeded.

BEGIN;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
SET LOCAL search_path = pg_catalog, extensions, public;

-- 1. Fail before creating accounts if required problem dependencies are absent.
CREATE TEMPORARY TABLE seed_required_problems (
    problem_number int PRIMARY KEY,
    difficulty text NOT NULL
) ON COMMIT DROP;

INSERT INTO seed_required_problems VALUES
    (1, 'Easy'), (20, 'Easy'), (21, 'Easy'), (70, 'Easy'), (121, 'Easy'),
    (3, 'Medium'), (49, 'Medium'), (102, 'Medium'), (200, 'Medium'), (322, 'Medium'),
    (23, 'Hard'), (42, 'Hard');

DO $check_problems$
DECLARE
    v_invalid text;
BEGIN
    SELECT string_agg(
        format('%s (expected %s; found %s)', s.problem_number, s.difficulty,
               COALESCE(p.problem_difficulty, 'missing/NULL')), ', ' ORDER BY s.problem_number
    ) INTO v_invalid
    FROM seed_required_problems s
    LEFT JOIN public.problems p USING (problem_number)
    WHERE p.problem_number IS NULL
       OR lower(p.problem_difficulty) IS DISTINCT FROM lower(s.difficulty);

    IF v_invalid IS NOT NULL THEN
        RAISE EXCEPTION 'Required existing problems are missing or incompatible: %', v_invalid
            USING HINT = 'Load problems_rows.csv into public.problems before running this script.';
    END IF;
END;
$check_problems$;

-- 2. Auth users -> email identities -> application profiles.
CREATE TEMPORARY TABLE seed_users ON COMMIT DROP AS
SELECT
    n AS user_number,
    format('5eed0001-0000-4000-8000-%s', lpad(n::text, 12, '0'))::uuid AS user_id,
    username, username || '.seed@example.test' AS email
FROM (VALUES
    (1, 'alice'), (2, 'ben'), (3, 'cara'), (4, 'diego'), (5, 'emma'), (6, 'finn')
) AS fixtures(n, username);

INSERT INTO auth.users (
    id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, confirmation_token, recovery_token,
    email_change_token_new, email_change_token_current, email_change,
    phone_change, phone_change_token, reauthentication_token, created_at, updated_at
)
SELECT
    user_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
    email, crypt('LocalSeedPassword123!', gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('username', username),
    '', '', '', '', '', '', '', '', now() - interval '14 days', now()
FROM seed_users
ON CONFLICT (id) DO NOTHING;

INSERT INTO auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
SELECT
    user_id::text, user_id,
    jsonb_build_object('sub', user_id, 'email', email, 'email_verified', true),
    'email', now(), now()
FROM seed_users
ON CONFLICT (provider_id, provider) DO NOTHING;

INSERT INTO public.users (user_id, username, email, profile_picture)
SELECT user_id, username, email, NULL FROM seed_users
ON CONFLICT (user_id) DO NOTHING;

-- 3. Fill normalized tags/links from the ENTIRE existing catalog. Identity IDs
-- are resolved by name; the legacy arrays on public.problems are never changed.
INSERT INTO public.tags (tag_name)
SELECT DISTINCT trim(t.name)
FROM public.problems p
CROSS JOIN LATERAL unnest(p.problem_tags) AS t(name)
WHERE trim(t.name) <> ''
ON CONFLICT (tag_name) DO NOTHING;

INSERT INTO public.problem_tags (problem_number, tag_id)
SELECT DISTINCT p.problem_number, t.tag_id
FROM public.problems p
CROSS JOIN LATERAL unnest(p.problem_tags) AS old_tag(name)
JOIN public.tags t ON t.tag_name = trim(old_tag.name)
ON CONFLICT (problem_number, tag_id) DO NOTHING;

-- 4. Solved and in-progress problems; dates support current/past standings.
INSERT INTO public.user_problems (user_id, problem_number, submission_state, created_at, updated_at)
SELECT
    u.user_id, f.problem_number, f.solved,
    CASE WHEN f.previous_week THEN date_trunc('week', now()) - interval '4 days'
         ELSE now() - interval '2 hours' END,
    CASE WHEN f.previous_week THEN date_trunc('week', now()) - interval '3 days'
         ELSE now() END
FROM (VALUES
    (1, 1, true, false), (1, 3, true, false), (1, 121, true, true), (1, 322, false, false),
    (2, 20, true, false), (2, 102, false, false),
    (3, 3, true, false), (3, 21, false, false),
    (4, 49, true, false), (4, 23, true, false), (4, 200, true, false),
    (5, 23, true, false), (5, 322, false, false),
    (6, 42, true, true), (6, 70, false, false)
) AS f(user_number, problem_number, solved, previous_week)
JOIN seed_users u USING (user_number)
ON CONFLICT (user_id, problem_number) DO NOTHING;

-- 5. Families -> memberships -> owners/admins -> invites/messages/challenges.
CREATE TEMPORARY TABLE seed_families ON COMMIT DROP AS
SELECT
    n AS family_number,
    format('5eed0002-0000-4000-8000-%s', lpad(n::text, 12, '0'))::uuid AS family_id,
    name
FROM (VALUES (1, 'Algorithm Avengers'), (2, 'Graph Explorers')) AS fixtures(n, name);

INSERT INTO public.families (id, name)
SELECT family_id, name FROM seed_families
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.user_families (user_id, family_id, completed_easy, completed_medium, completed_hard)
SELECT
    u.user_id, f.family_id,
    count(*) FILTER (WHERE up.submission_state AND lower(p.problem_difficulty) = 'easy'),
    count(*) FILTER (WHERE up.submission_state AND lower(p.problem_difficulty) = 'medium'),
    count(*) FILTER (WHERE up.submission_state AND lower(p.problem_difficulty) = 'hard')
FROM (VALUES (1, 1), (1, 2), (1, 3), (2, 4), (2, 5), (2, 6)) AS m(family_number, user_number)
JOIN seed_users u USING (user_number)
JOIN seed_families f USING (family_number)
LEFT JOIN public.user_problems up ON up.user_id = u.user_id
LEFT JOIN public.problems p ON p.problem_number = up.problem_number
GROUP BY u.user_id, f.family_id
ON CONFLICT (user_id, family_id) DO NOTHING;

INSERT INTO public.family_owners (family_id, user_id)
SELECT f.family_id, u.user_id
FROM (VALUES (1, 1), (2, 4)) AS roles(family_number, user_number)
JOIN seed_families f USING (family_number)
JOIN seed_users u USING (user_number)
ON CONFLICT (family_id) DO NOTHING;

INSERT INTO public.family_admins (family_id, user_id)
SELECT f.family_id, u.user_id
FROM (VALUES (1, 2), (2, 5)) AS roles(family_number, user_number)
JOIN seed_families f USING (family_number)
JOIN seed_users u USING (user_number)
ON CONFLICT (family_id, user_id) DO NOTHING;

INSERT INTO public.family_invites (invited_user_id, family_id, invite_status)
SELECT u.user_id, f.family_id, i.status
FROM (VALUES
    (1, 2, 'accepted'), (2, 5, 'accepted'),
    (1, 6, 'pending'), (2, 1, 'pending'), (1, 4, 'rejected')
) AS i(family_number, user_number, status)
JOIN seed_families f USING (family_number)
JOIN seed_users u USING (user_number)
ON CONFLICT (invited_user_id, family_id) DO NOTHING;

INSERT INTO public.family_messages (message_id, family_id, user_id, message_string)
SELECT
    format('5eed0005-0000-4000-8000-%s', lpad(m.n::text, 12, '0'))::uuid,
    f.family_id, u.user_id, m.message
FROM (VALUES
    (1, 1, 1, 'Welcome! Share an approach and one thing you learned this week.'),
    (2, 1, 2, 'A stack made the bracket problem much easier to reason about.'),
    (3, 1, 3, 'Can we compare sliding window solutions at our next check-in?'),
    (4, 2, 4, 'This week we are practicing graph traversal and heap problems.'),
    (5, 2, 5, 'Try writing down the heap invariant before implementing the merge.'),
    (6, 2, 6, 'I finished the rain-water problem last week and am trying coin change next.')
) AS m(n, family_number, user_number, message)
JOIN seed_families f USING (family_number)
JOIN seed_users u USING (user_number)
ON CONFLICT (message_id) DO NOTHING;

INSERT INTO public.challenges (
    id, family_id, required_easy, required_medium, required_hard,
    points_easy, points_medium, points_hard, start_date, end_date,
    punishment_description, reward_description, problem_order, created_by
)
SELECT
    format('5eed0006-0000-4000-8000-%s', lpad(c.n::text, 12, '0'))::uuid,
    f.family_id, c.easy, c.medium, c.hard, 1, 2, 3,
    date_trunc('week', CURRENT_DATE)::date - c.days_back,
    date_trunc('week', CURRENT_DATE)::date - c.days_back + 6,
    'Explain a missed problem at the next family check-in.',
    'Choose the topic for the next family practice session.', c.problem_order, u.user_id
FROM (VALUES
    (1, 1, 1, 0, 1, 1, 0, ARRAY[1, 20, 3]),
    (2, 2, 4, 0, 0, 1, 1, ARRAY[49, 200, 23]),
    (3, 1, 1, 7, 1, 0, 0, ARRAY[121, 70]),
    (4, 2, 4, 7, 0, 0, 1, ARRAY[42])
) AS c(n, family_number, user_number, days_back, easy, medium, hard, problem_order)
JOIN seed_families f USING (family_number)
JOIN seed_users u USING (user_number)
ON CONFLICT (id) DO NOTHING;

-- 6. Social graph -> posts -> likes/comments -> comment likes.
INSERT INTO public.followers (follower_id, following_id)
SELECT follower.user_id, followed.user_id
FROM (VALUES
    (1, 2), (1, 3), (1, 4), (2, 1), (2, 3),
    (3, 1), (4, 5), (4, 6), (5, 4), (6, 4), (6, 1)
) AS edges(follower_number, following_number)
JOIN seed_users follower ON follower.user_number = edges.follower_number
JOIN seed_users followed ON followed.user_number = edges.following_number
ON CONFLICT (follower_id, following_id) DO NOTHING;

CREATE TEMPORARY TABLE seed_posts ON COMMIT DROP AS
SELECT
    n AS post_number,
    format('5eed0003-0000-4000-8000-%s', lpad(n::text, 12, '0'))::uuid AS post_id,
    u.user_id, f.problem_number, description, solution, time_complexity, space_complexity
FROM (VALUES
    (1, 1, 1, 'Store values already seen so complement lookups are constant time.',
     'Look up target - value in a map before storing the current index.', 'O(n)', 'O(n)'),
    (2, 2, 20, 'The stack represents the closing brackets I still expect to see.',
     'Push expected closing brackets; compare closing characters with the stack top.', 'O(n)', 'O(n)'),
    (3, 3, 3, 'Move the left boundary past the previous occurrence of a repeated character.',
     'Track last-seen indices and maintain a window without duplicate characters.', 'O(n)', 'O(min(n, k))'),
    (4, 4, 49, 'Sorting each word gives a convenient grouping key.',
     'Group original words in a map keyed by their sorted letters.', 'O(n * k log k)', 'O(n * k)'),
    (5, 5, 23, 'A heap selects the smallest available node from all lists.',
     'Heapify list heads; repeatedly pop the minimum and push its successor.', 'O(N log k)', 'O(k)'),
    (6, 6, 42, 'Two pointers avoid allocating prefix and suffix maximum arrays.',
     'Move the pointer at the smaller boundary and accumulate water below its running maximum.', 'O(n)', 'O(1)'),
    (7, 1, 121, 'Track the cheapest purchase price while scanning forward.',
     'Update the minimum price and the best difference between today and the minimum.', 'O(n)', 'O(1)'),
    (8, 4, 200, 'Mark land as visited as soon as it enters the traversal.',
     'Traverse each unvisited land region and count the traversal starts.', 'O(rows * cols)', 'O(rows * cols)')
) AS f(n, user_number, problem_number, description, solution, time_complexity, space_complexity)
JOIN seed_users u USING (user_number);

INSERT INTO public.posts (
    post_id, user_id, problem_number, post_description, user_solution,
    user_time_complexity, user_space_complexity, solution_url, audio_path, created_at, updated_at
)
SELECT
    s.post_id, s.user_id, s.problem_number, s.description, s.solution,
    s.time_complexity, s.space_complexity, NULL, NULL, up.updated_at, up.updated_at
FROM seed_posts s
JOIN public.user_problems up ON up.user_id = s.user_id AND up.problem_number = s.problem_number
ON CONFLICT (post_id) DO NOTHING;

-- Cached like counts are maintained by the existing database triggers.
INSERT INTO public.post_likes (post_id, user_id)
SELECT p.post_id, u.user_id
FROM (VALUES
    (1, 2), (1, 3), (1, 4), (2, 1), (2, 3), (3, 1),
    (4, 5), (4, 6), (5, 4), (6, 4), (6, 5), (7, 2)
) AS likes(post_number, user_number)
JOIN seed_posts p USING (post_number)
JOIN seed_users u USING (user_number)
ON CONFLICT (user_id, post_id) DO NOTHING;

CREATE TEMPORARY TABLE seed_comments ON COMMIT DROP AS
SELECT
    n AS comment_number,
    format('5eed0004-0000-4000-8000-%s', lpad(n::text, 12, '0'))::uuid AS comment_id,
    p.post_id, u.user_id, message
FROM (VALUES
    (1, 1, 2, 'Checking the complement before inserting also handles repeated values.'),
    (2, 1, 3, 'The map invariant made the correctness argument much clearer.'),
    (3, 2, 1, 'An early length check is useful for odd-length strings.'),
    (4, 3, 2, 'Keeping the left boundary monotonic was the key detail for me.'),
    (5, 4, 5, 'A frequency tuple is another useful key when the alphabet is fixed.'),
    (6, 5, 4, 'The heap only needs one node from each list.'),
    (7, 6, 5, 'Writing down both running maxima helped me follow the pointer movement.'),
    (8, 8, 6, 'An iterative traversal avoids recursion depth issues on large grids.')
) AS c(n, post_number, user_number, message)
JOIN seed_posts p USING (post_number)
JOIN seed_users u USING (user_number);

INSERT INTO public.post_comments (comment_id, post_id, user_id, comment_text)
SELECT comment_id, post_id, user_id, message FROM seed_comments
ON CONFLICT (comment_id) DO NOTHING;

INSERT INTO public.comment_likes (comment_id, user_id)
SELECT c.comment_id, u.user_id
FROM (VALUES (1, 1), (1, 3), (2, 2), (3, 2), (4, 3), (5, 4), (6, 5), (7, 6), (8, 4))
    AS likes(comment_number, user_number)
JOIN seed_comments c USING (comment_number)
JOIN seed_users u USING (user_number)
ON CONFLICT (user_id, comment_id) DO NOTHING;

COMMIT;
