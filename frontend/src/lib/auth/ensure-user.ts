import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { createUser } from '@/lib/api/users';

// A session is required: users.user_id references auth.users and POST /users
// verifies the token before assigning that ID. Never overwrite an existing profile.
export async function ensureUser(supabase: SupabaseClient, session: Session) {
  const findUser = () =>
    supabase
      .from('users')
      .select('user_id')
      .eq('user_id', session.user.id)
      .maybeSingle();

  const { data, error } = await findUser();
  if (error) throw error;
  if (data) return;

  const username = session.user.user_metadata.username;
  const email = session.user.email;
  if (typeof username !== 'string' || !username.trim() || !email) {
    throw new Error(
      'Account is missing the username or email needed for a profile',
    );
  }

  try {
    await createUser({ username, email }, session.access_token);
  } catch (createError) {
    // Another tab may have created it, or the insert may have committed before
    // its response was lost. Only continue if the user's row actually exists.
    const { data: existing, error: lookupError } = await findUser();
    if (lookupError || !existing) throw createError;
  }
}
