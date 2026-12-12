import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "@/lib/types/database";
import { getPublicEnv } from "@/lib/env";
import { safeNext } from "@/lib/safe-redirect";

export const dynamic = "force-dynamic";

/**
 * Completes e-mail confirmation, password recovery and Google OAuth (PKCE code exchange).
 *
 * Session cookies are written straight onto the redirect response (not via next/headers `cookies()`), and every
 * failure ends in a redirect to /login instead of an unhandled exception: on Netlify an uncaught error here shows the
 * bare "This function has crashed" page even though Supabase has already confirmed the account.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"));
  const failure = (reason: string) => NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(reason)}`);

  if (!code) return failure("callback");

  try {
    const env = getPublicEnv();
    const pending: { name: string; value: string; options: Record<string, unknown> }[] = [];
    const supabase = createServerClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          list.forEach((c) => pending.push(c as (typeof pending)[number]));
        },
      },
    });

    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      console.error("[auth/callback] code exchange failed:", error.code ?? "", error.message);
      // The link was opened in a different browser than the one that signed up (no PKCE verifier cookie):
      // the e-mail is confirmed, the user just has to sign in here.
      return failure(error.code === "flow_state_not_found" || /code verifier/i.test(error.message) ? "link_other_browser" : "callback");
    }

    const response = NextResponse.redirect(`${origin}${next}`);
    for (const { name, value, options } of pending) response.cookies.set(name, value, options);
    return response;
  } catch (err) {
    console.error("[auth/callback] unexpected error:", err);
    return failure("callback");
  }
}
