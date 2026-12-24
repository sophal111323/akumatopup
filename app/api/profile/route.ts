import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { z } from "zod";
import { getCustomer, googleConfig, noStore } from "@/lib/googleAuth";
import { publicRateLimit } from "@/lib/apiSecurity";
import { profileFields } from "@/lib/customerProfile";
import { prisma } from "@/lib/prisma";
import { MAX_AVATAR_BYTES } from "@/lib/walletDisplay";

const fields = z.object({
  name: z.string().trim().min(1).max(60).regex(/^[^\p{Cc}\u202a-\u202e\u2066-\u2069]+$/u),
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9_][a-z0-9._]{2,29}$/),
});
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers: noStore });

export async function POST(req: NextRequest) {
  const config = googleConfig();
  const user = config && await getCustomer(config, req.cookies.get(config.sessionCookie)?.value);
  if (!config || !user) return fail("signed_out", 401);
  if (req.headers.get("origin") !== config.origin) return fail("origin", 403);
  const limited = publicRateLimit(req, "profile-edit", { limit: 12, windowMs: 60_000 });
  if (limited) return limited;
  if (!req.headers.get("content-type")?.startsWith("multipart/form-data")) return fail("invalid", 400);
  const length = Number(req.headers.get("content-length"));
  if (length > MAX_AVATAR_BYTES + 16384) return fail("size", 413);
  if (!req.body) return fail("invalid", 400);
  let bytes = 0;
  const bounded = req.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      bytes += chunk.byteLength;
      if (bytes > MAX_AVATAR_BYTES + 16384) controller.error(new Error("size"));
      else controller.enqueue(chunk);
    },
  }));
  const form = await new Response(bounded, { headers: req.headers }).formData().catch(() => null);
  if (bytes > MAX_AVATAR_BYTES + 16384) return fail("size", 413);
  if (!form) return fail("invalid", 400);
  const parsed = fields.safeParse({ name: form.get("name"), username: form.get("username") });
  if (!parsed.success) return fail(parsed.error.issues[0].path[0] === "name" ? "name" : "username", 400);

  const file = form.get("avatar");
  let avatar: string | null | undefined = form.get("removeAvatar") === "1" ? null : undefined;
  if (file !== null) {
    if (typeof file === "string" || !file.size || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      return fail("image", 400);
    }
    if (file.size > MAX_AVATAR_BYTES) return fail("size", 413);
    try {
      const source = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 24_000_000 });
      const meta = await source.metadata();
      if (!["jpeg", "png", "webp"].includes(meta.format) || (meta.pages ?? 1) !== 1) return fail("image", 400);
      const thumbnail = await source.rotate().resize(256, 256, { fit: "cover" }).webp({ quality: 86 }).toBuffer();
      avatar = "data:image/webp;base64," + thumbnail.toString("base64");
    } catch {
      return fail("image", 400);
    }
  }

  try {
    const changes = { ...parsed.data, avatar };
    const saved = await prisma.customerProfile.upsert({
      where: { customerId: user.sub }, create: { customerId: user.sub, ...changes },
      update: changes, select: profileFields,
    });
    return NextResponse.json({ user: { ...saved, email: user.email } }, { headers: noStore });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") return fail("taken", 409);
    return fail("unavailable", 503);
  }
}
