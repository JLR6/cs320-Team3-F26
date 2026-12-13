import type { Metadata } from 'next';
import Link from 'next/link';
import { LoginForm } from '@/components/auth/LoginForm';
import { getSafeNext } from '@/lib/utils';
import { AppCard, AppCardHeader, AppCardContent } from '@/components/app-card';

export const metadata: Metadata = {
  title: 'Log in | LeetMeet',
};

type SearchParams = Promise<{
  next?: string | string[];
  error?: string | string[];
}>;

// repeated params arrive as arrays, so use the first
const first = (value?: string | string[]) =>
  Array.isArray(value) ? value[0] : value;

export default async function LoginPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const next = getSafeNext(first(params.next) ?? null);
  const confirmFailed = first(params.error) === 'auth_callback_failed';
  const profileSetupFailed = first(params.error) === 'profile_setup_failed';

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-muted">
      <AppCard>
        <AppCardHeader size="lg">LeetMeet</AppCardHeader>

        <AppCardContent>
          {confirmFailed && (
            <p
              role="alert"
              className="rounded-md border border-destructive/50 px-3 py-2 mt-2 text-xs text-destructive font-semibold"
            >
              That confirmation link didn't work. If you already confirmed your
              email, just log in.
            </p>
          )}
          {profileSetupFailed && (
            <p role="alert" className="text-sm text-destructive">
              Your email is confirmed, but profile setup failed. Sign in to try
              again.
            </p>
          )}

          <LoginForm next={next} />

          <div className="w-full flex mt-5">
            <Link href="/forgotPass">Forgot Password?</Link>
            <Link href="/signup" className="ml-auto mr-1">
              Sign Up
            </Link>
          </div>
        </AppCardContent>
      </AppCard>
    </div>
  );
}
