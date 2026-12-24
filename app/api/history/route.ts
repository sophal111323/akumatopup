import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { googleConfig, getCustomer, noStore } from "@/lib/googleAuth";
import { prisma } from "@/lib/prisma";
import { generateOrderToken } from "@/lib/orderToken";
import { publicRateLimit } from "@/lib/apiSecurity";

const pageSize = 10;
const filters = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  q: z.string().trim().max(80).default(""),
  status: z.enum(["all", "open", "done", "closed"]).default("all"),
});

export async function GET(req: NextRequest) {
  const config = googleConfig();
  const user = config && await getCustomer(config, req.cookies.get(config.sessionCookie)?.value);
  if (!user) return NextResponse.json({ error: "signed_out" }, { status: 401, headers: noStore });
  const limited = publicRateLimit(req, "order-history", { limit: 90, windowMs: 60000 });
  if (limited) return limited;

  const parsed = filters.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400, headers: noStore });
  const { page, q, status } = parsed.data;
  const where: Prisma.OrderWhereInput = { customerId: user.sub };
  const now = new Date();
  const expired = { status: "PENDING", paymentExpiresAt: { lte: now } };
  if (status === "open") {
    where.OR = [
      { status: { in: ["PAID", "PROCESSING"] } },
      { status: "PENDING", paymentExpiresAt: null },
      { status: "PENDING", paymentExpiresAt: { gt: now } },
    ];
  }
  if (status === "done") where.status = "DELIVERED";
  if (status === "closed") {
    where.OR = [{ status: { in: ["CANCELLED", "FAILED", "EXPIRED", "REFUNDED"] } }, expired];
  }
  if (q) {
    const match = { contains: q.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" as const };
    where.AND = [{ OR: [
      { orderNumber: match }, { playerUid: match }, { game: { name: match } },
      { randomPackage: { name: match } }, { isRandomSpin: false, product: { name: match } },
    ] }];
  }
  const [total, rows] = await prisma.$transaction([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: (page - 1) * pageSize, take: pageSize,
      select: {
        orderNumber: true, status: true, playerUid: true, createdAt: true, amountUsd: true,
        paymentMethod: true, paymentExpiresAt: true, isRandomSpin: true,
        game: { select: { name: true, slug: true } },
        product: { select: { name: true } }, randomPackage: { select: { name: true } },
        spinTransaction: { select: { status: true, winningRewardLabel: true } },
      },
    }),
  ], { isolationLevel: "RepeatableRead" });
  const orders = rows.map(row => ({
    orderNumber: row.orderNumber, createdAt: row.createdAt, playerUid: row.playerUid,
    game: row.game.name, product: row.randomPackage?.name ?? row.product.name,
    amountUsd: row.amountUsd, paymentMethod: row.paymentMethod,
    status: row.status === "PENDING" && row.paymentExpiresAt && row.paymentExpiresAt <= now ? "EXPIRED" : row.status,
    reward: row.spinTransaction?.winningRewardLabel,
    canResume: row.game.slug === "freefire-lucky" && row.isRandomSpin &&
      ["PAID", "PROCESSING", "DELIVERED"].includes(row.status) &&
      (!row.spinTransaction || ["PENDING", "SPUN"].includes(row.spinTransaction.status)),
    token: generateOrderToken(row.orderNumber),
  }));
  return NextResponse.json({ orders, total, page, pages: Math.ceil(total / pageSize) }, { headers: noStore });
}
