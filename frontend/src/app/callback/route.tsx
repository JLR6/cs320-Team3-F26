import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { ensureUser } from '@/lib/auth/ensure-user';

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = searchParams.get('next') ?? '/feed';

  // allow redirects only to local paths
  const safeNext =
    next.startsWith('/') && !next.startsWith('//') ? next : '/feed';

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data.session) {
      // Password recovery also uses this callback and must remain reachable
      // even for accounts whose application profile needs repair.
      if (safeNext !== '/passReset') {
        try {
          await ensureUser(supabase, data.session);
        } catch {
          await supabase.auth.signOut({ scope: 'local' });
          const login = new URL('/login', origin);
          login.searchParams.set('error', 'profile_setup_failed');
          login.searchParams.set('next', safeNext);
          return NextResponse.redirect(login);
        }
      }
      return NextResponse.redirect(new URL(safeNext, origin));
    }
  }

  return NextResponse.redirect(
    new URL('/login?error=auth_callback_failed', origin),
  );
}
