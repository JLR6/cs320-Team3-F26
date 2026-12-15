-- The roster endpoint queries user_families as the authenticated caller.
-- The old SELECT policy exposed only that caller's membership, so the family
-- leaderboard rendered one person even when challenge standings included everyone.
DROP POLICY IF EXISTS "Users can view which families they are members of"
    ON public.user_families;

CREATE POLICY "Family members can view their family roster"
    ON public.user_families
    FOR SELECT TO authenticated
    USING (public.is_family_member(family_id));

-- is_family_member is SECURITY DEFINER, so its membership lookup bypasses this
-- policy without recursive RLS. Non-members cannot read the roster. Existing
-- INSERT/UPDATE/DELETE policies continue to restrict membership changes.
