import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import fs from "fs";
import path from "path";
import sharp from "sharp";

export const dynamic = "force-dynamic";

const MIME_MAP: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  svg: "image/svg+xml",
};

// Uploaded files (incl. SVG) must never run script or be MIME-sniffed.
const UPLOAD_SECURITY_HEADERS = {
  "Content-Security-Policy": "default-src 'none'; sandbox",
  "X-Content-Type-Options": "nosniff",
};

interface CachedImage {
  data: Uint8Array;
  mimeType: string;
  etag: string;
}

const globalForUploadCache = globalThis as unknown as {
  __uploadImageCache?: Map<string, CachedImage>;
};

const imageCache =
  globalForUploadCache.__uploadImageCache ??
  (globalForUploadCache.__uploadImageCache = new Map<string, CachedImage>());

const MAX_CACHE_ENTRIES = 200;

function setCachedImage(key: string, value: CachedImage) {
  if (imageCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = imageCache.keys().next().value;
    if (oldestKey) imageCache.delete(oldestKey);
  }
  imageCache.set(key, value);
}

async function optimizeImageBuffer(
  raw: Uint8Array,
  mimeType: string,
  acceptsWebp: boolean
): Promise<{ data: Uint8Array; mimeType: string }> {
  // Skip SVG, GIF, already-WebP, or small images (< 80 KB)
  if (
    !acceptsWebp ||
    mimeType === "image/svg+xml" ||
    mimeType === "image/gif" ||
    mimeType === "image/webp" ||
    raw.byteLength < 80 * 1024
  ) {
    return { data: raw, mimeType };
  }

  try {
    const optimized = await sharp(raw)
      .rotate()
      .resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();

    if (optimized.byteLength < raw.byteLength) {
      return { data: new Uint8Array(optimized), mimeType: "image/webp" };
    }
  } catch {
    // Fallback to original buffer if sharp fails on an unusual image
  }

  return { data: raw, mimeType };
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ filename: string }> }
) {
  const { filename } = await params;
  if (!filename || !/^[a-zA-Z0-9._-]+\.(png|jpg|jpeg|webp|gif|svg)$/i.test(filename)) {
    return new NextResponse("Invalid filename", { status: 400 });
  }

  const acceptsWebp = (req.headers.get("accept") || "").includes("image/webp");
  const cacheKey = `${filename}:${acceptsWebp ? "webp" : "orig"}`;
  const etag = `"${cacheKey}"`;

  if (req.headers.get("if-none-match") === etag) {
    return new NextResponse(null, {
      status: 304,
      headers: {
        ETag: etag,
        "Cache-Control": "public, max-age=31536000, immutable",
        Vary: "Accept",
        ...UPLOAD_SECURITY_HEADERS,
      },
    });
  }

  const cached = imageCache.get(cacheKey);
  if (cached) {
    return new NextResponse(Buffer.from(cached.data), {
      status: 200,
      headers: {
        "Content-Type": cached.mimeType,
        "Content-Length": cached.data.byteLength.toString(),
        "Cache-Control": "public, max-age=31536000, immutable",
        ETag: cached.etag,
        Vary: "Accept",
        ...UPLOAD_SECURITY_HEADERS,
      },
    });
  }

  try {
    // 1. Try fetching from Database (works seamlessly on Vercel serverless)
    const file = await prisma.uploadedFile.findUnique({
      where: { filename },
    });

    if (file) {
      const optimized = await optimizeImageBuffer(
        new Uint8Array(file.data),
        file.mimeType,
        acceptsWebp
      );
      setCachedImage(cacheKey, { ...optimized, etag });

      return new NextResponse(Buffer.from(optimized.data), {
        status: 200,
        headers: {
          "Content-Type": optimized.mimeType,
          "Content-Length": optimized.data.byteLength.toString(),
          "Cache-Control": "public, max-age=31536000, immutable",
          ETag: etag,
          Vary: "Accept",
          ...UPLOAD_SECURITY_HEADERS,
        },
      });
    }

    // 2. Fallback to local disk (for localhost dev legacy files)
    const localPath = path.join(process.cwd(), "public", "uploads", filename);
    if (fs.existsSync(localPath)) {
      const ext = filename.split(".").pop()?.toLowerCase() || "png";
      const mimeType = MIME_MAP[ext] || "application/octet-stream";
      const buffer = await fs.promises.readFile(localPath);
      const optimized = await optimizeImageBuffer(
        new Uint8Array(buffer),
        mimeType,
        acceptsWebp
      );
      setCachedImage(cacheKey, { ...optimized, etag });

      return new NextResponse(Buffer.from(optimized.data), {
        status: 200,
        headers: {
          "Content-Type": optimized.mimeType,
          "Content-Length": optimized.data.byteLength.toString(),
          "Cache-Control": "public, max-age=31536000, immutable",
          ETag: etag,
          Vary: "Accept",
          ...UPLOAD_SECURITY_HEADERS,
        },
      });
    }

    return new NextResponse("File not found", { status: 404 });
  } catch (error) {
    console.error("[uploads] Serve file error:", error);
    return new NextResponse("Error loading file", { status: 500 });
  }
}

