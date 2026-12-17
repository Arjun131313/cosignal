import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isProtectedPath, signInRedirect } from "../access";
import type { Database } from "../database.types";
import { getPublicSupabaseConfig } from "../env";

/**
 * Runs before every matched request: refreshes the Supabase session cookie and
 * sends signed-out visitors away from protected areas. This is an optimistic
 * check only; every page and server action checks again on the server.
 */
export async function updateSession(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const config = getPublicSupabaseConfig();

  if (!config) {
    // Not configured: nobody can be signed in, so protected pages go to sign-in (which shows the setup notice).
    if (isProtectedPath(pathname)) return NextResponse.redirect(new URL(signInRedirect(pathname, search), request.url));
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient<Database>(config.url, config.key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // Do not run code between createServerClient and getClaims: it refreshes the session.
  let signedIn = false;
  try {
    const { data } = await supabase.auth.getClaims();
    signedIn = Boolean(data?.claims?.sub);
  } catch {
    signedIn = false;
  }

  if (!signedIn && isProtectedPath(pathname)) {
    const redirect = NextResponse.redirect(new URL(signInRedirect(pathname, search), request.url));
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }

  return response;
}
