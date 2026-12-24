import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { getClientIp } from "@/lib/getIp";
import { applyRateLimit } from "@/lib/rateLimit";
import { adminApiErrorResponse } from "@/lib/adminApiError";
import {
  generate6DigitCode,
  hashOtpCode,
  sendTelegramOtpAlert,
  TELEGRAM_OTP_TTL_SECONDS,
} from "@/lib/adminTelegramKey";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const PENDING_2FA_COOKIE = "admin_2fa_pending";

function getAdminJwtSecret() {
  const secret = process.env.ADMIN_JWT_SECRET;
  if (!secret) throw new Error("ADMIN_JWT_SECRET is not set");
  return secret;
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);

  try {
    // Rate limit resend to 5 times per 15 min per IP
    const rl = await applyRateLimit(`admin-otp-resend:${ip}`, 5, 15 * 60 * 1000, ip);
    if (rl) return rl;

    const pendingToken = req.cookies.get(PENDING_2FA_COOKIE)?.value;
    if (!pendingToken) {
      return NextResponse.json(
        { error: "Session បានផុតកំណត់។ សូម Login ម្តងទៀត។" },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }

    let payload: { type?: string; adminId?: string; email?: string } | null = null;
    try {
      payload = jwt.verify(pendingToken, getAdminJwtSecret(), {
        algorithms: ["HS256"],
      }) as { type?: string; adminId?: string; email?: string };
    } catch {
      return NextResponse.json(
        { error: "Session បានផុតកំណត់។ សូម Login ម្តងទៀត។" },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (!payload?.adminId || !payload?.email) {
      return NextResponse.json(
        { error: "Session មិនត្រឹមត្រូវ។ សូម Login ម្តងទៀត។" },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }

    // Generate fresh 6-digit code
    const code = generate6DigitCode();
    const codeHash = hashOtpCode(code);
    await sendTelegramOtpAlert(payload.email, code);

    const newPendingToken = jwt.sign(
      {
        type: "admin-2fa-pending",
        adminId: payload.adminId,
        email: payload.email,
        codeHash: codeHash,
      },
      getAdminJwtSecret(),
      { algorithm: "HS256", expiresIn: TELEGRAM_OTP_TTL_SECONDS }
    );

    const res = NextResponse.json(
      {
        ok: true,
        message: "កូដថ្មី 6 ខ្ទង់ត្រូវបានផ្ញើទៅ Telegram Bot រួចរាល់ហើយ!",
      },
      { headers: { "Cache-Control": "no-store" } }
    );

    const isProduction = process.env.NODE_ENV === "production";
    res.cookies.set(PENDING_2FA_COOKIE, newPendingToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: "lax",
      path: "/",
      maxAge: TELEGRAM_OTP_TTL_SECONDS,
    });

    return res;
  } catch (err) {
    return adminApiErrorResponse(err);
  }
}
