import { NextRequest, NextResponse } from "next/server";
import { finishGoogle, googleConfig, noStore, readFlow, returnPage, SESSION_SECONDS } from "@/lib/googleAuth";

export async function GET(req: NextRequest) {
  const config = googleConfig();
  if (!config) return new NextResponse("Google sign-in is unavailable.", { status: 503, headers: noStore });

  const params = req.nextUrl.searchParams;
  const login = await readFlow(config, req.cookies.get(config.flowCookie)?.value, params.get("state"));
  const page = returnPage(config.origin, login?.returnTo);
  const code = params.get("code");
  let session: string | undefined;
  if (login && code && !params.has("error")) {
    try {
      session = await finishGoogle(config, login, code);
    } catch {
      // Do not log authorization codes, tokens or account information.
    }
  }
  const cancelled = login && params.get("error") === "access_denied";
  page.searchParams.set("googleLogin", session ? "success" : cancelled ? "cancelled" : "error");
  const res = NextResponse.redirect(page, { status: 303, headers: noStore });
  if (login) res.cookies.set(config.flowCookie, "", { ...config.cookie, maxAge: 0 });
  if (session) res.cookies.set(config.sessionCookie, session, { ...config.cookie, maxAge: SESSION_SECONDS });
  return res;
}
