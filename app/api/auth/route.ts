import { readProfile } from "@/lib/customerProfile";
import { NextRequest, NextResponse } from "next/server";
import { beginGoogle, FLOW_SECONDS, getCustomer, googleConfig, noStore } from "@/lib/googleAuth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const config = googleConfig();
  const user = config && await getCustomer(config, req.cookies.get(config.sessionCookie)?.value);
  return NextResponse.json({
    authenticated: Boolean(user),
    user: user ? await readProfile(user) : null,
  }, { headers: noStore });
}

async function changeSession(req: NextRequest, logout: boolean) {
  const config = googleConfig();
  if (!config) return NextResponse.json({ error: "unconfigured" }, { status: 503, headers: noStore });
  if (req.headers.get("origin") !== config.origin) {
    return NextResponse.json({ error: "wrong_origin" }, { status: 403, headers: noStore });
  }
  if (logout) {
    const res = NextResponse.json({ authenticated: false }, { headers: noStore });
    for (const name of [config.sessionCookie, config.flowCookie]) {
      res.cookies.set(name, "", { ...config.cookie, maxAge: 0 });
    }
    return res;
  }
  const body = await req.json().catch(() => null);
  const { url, token } = await beginGoogle(config, body?.returnTo);
  const res = NextResponse.json({ url }, { headers: noStore });
  res.cookies.set(config.flowCookie, token, { ...config.cookie, maxAge: FLOW_SECONDS });
  return res;
}

export function POST(req: NextRequest) {
  return changeSession(req, false);
}

export function DELETE(req: NextRequest) {
  return changeSession(req, true);
}
