import { readProfile } from "@/lib/customerProfile";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { publicRateLimit } from "@/lib/apiSecurity";
import { googleConfig, getCustomer, noStore } from "@/lib/googleAuth";
import { prisma } from "@/lib/prisma";
import { createDeposit, depositView, reconcileDeposit, usdCents, savedSpins, walletSnapshot, walletTotal } from "@/lib/wallet";

const command = z.discriminatedUnion("action", [
  z.object({ action: z.literal("deposit"), amount: z.string().max(8) }).strict(),
  z.object({ action: z.literal("check"), id: z.string().uuid() }).strict(),
]);

function reply(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: noStore });
}

async function handle(req: NextRequest) {
  const config = googleConfig();
  const user = config && await getCustomer(config, req.cookies.get(config.sessionCookie)?.value);
  if (!config || !user) return reply({ error: "signed_out" }, 401);
  try {
    if (req.method === "GET" || req.method === "HEAD") {
      if (req.nextUrl.searchParams.has("spins")) {
        return reply({ spins: await savedSpins(user.sub) });
      }
      if (req.nextUrl.searchParams.has("summary")) {
        return reply({ balanceCents: await walletTotal(user.sub) });
      }
      return reply({ user: await readProfile(user), ...await walletSnapshot(user.sub) });
    }
    if (req.headers.get("origin") !== config.origin) return reply({ error: "origin" }, 403);
    const parsed = command.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return reply({ error: "invalid" }, 400);
    const data = parsed.data;
    const limited = publicRateLimit(req, "wallet-" + data.action, {
      limit: data.action === "deposit" ? 8 : 60, windowMs: 60_000,
    });
    if (limited) return limited;
    if (data.action === "deposit") {
      const amount = usdCents(data.amount);
      if (!amount) return reply({ error: "amount" }, 400);
      const row = await createDeposit(user.sub, amount, config.origin);
      if (!row) return reply({ error: "unavailable" }, 503);
      return reply({ user: await readProfile(user), deposit: depositView(row), ...await walletSnapshot(user.sub) });
    }
    const row = await prisma.walletDeposit.findFirst({ where: { id: data.id, customerId: user.sub } });
    if (!row) return reply({ error: "not_found" }, 404);
    const checked = await reconcileDeposit(row);
    return reply({ user: await readProfile(user), deposit: depositView(checked), ...await walletSnapshot(user.sub) });
  } catch {
    return reply({ error: "verification_unavailable" }, 502);
  }
}

export { handle as GET, handle as POST };
