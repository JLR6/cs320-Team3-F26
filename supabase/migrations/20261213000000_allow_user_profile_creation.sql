-- Profile creation follows Supabase signup (or email confirmation). The user's
-- token must own the auth ID referenced by the new application profile.
CREATE POLICY "Users can create their own profile" ON public.users
    FOR INSERT TO authenticated
    WITH CHECK (user_id = (SELECT auth.uid()));
