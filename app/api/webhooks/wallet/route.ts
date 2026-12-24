import { NextRequest, NextResponse } from "next/server";
import { parseKhqrpayWebhookEvent, verifyKhqrpayWebhookSignature } from "@/lib/payment/providers/khqrpay";
import { prisma } from "@/lib/prisma";
import { reconcileDeposit } from "@/lib/wallet";
import { publicRateLimit } from "@/lib/apiSecurity";

export async function POST(req: NextRequest) {
  const limited = publicRateLimit(req, "wallet-webhook", { limit: 180, windowMs: 60_000 });
  if (limited) return limited;
  const raw = await req.text();
  if (!verifyKhqrpayWebhookSignature(Object.fromEntries(req.headers.entries()), raw)) {
    return new NextResponse(null, { status: 401 });
  }
  let event;
  try {
    event = parseKhqrpayWebhookEvent(JSON.parse(raw));
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  if (!event || event.id.length > 128) return new NextResponse(null, { status: 400 });
  // A notification only triggers a lookup. Never credit from the submitted event.
  try {
    const row = await prisma.walletDeposit.findUnique({ where: { paymentRef: event.id } });
    if (row && row.status !== "PAID") {
      const result = await reconcileDeposit(row);
      if (result.status === "PENDING" && event.status === "paid") return new NextResponse(null, { status: 503 });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return new NextResponse(null, { status: 503 });
  }
}
