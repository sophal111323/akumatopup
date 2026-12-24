import Image from "next/image";

const logo = "/khqr-logo.png";
const red = "#e1232d";

export function KhqrHeader() {
  return (
    <span className="flex h-14 items-center justify-center overflow-hidden" style={{ backgroundColor: red }}>
      <Image src={logo} alt="KHQR" width={800} height={457} unoptimized
        className="h-auto w-[150px] shrink-0" />
    </span>
  );
}

// Use the same local wordmark in saved payment cards. Only crop its red padding.
export async function drawKhqrHeader(
  ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius = 0
) {
  const image = new window.Image();
  image.src = logo;
  await image.decode();
  const w = Math.min(width * 0.6, height * 2.7);
  const h = w * image.naturalHeight / image.naturalWidth;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, [radius, radius, 0, 0]);
  ctx.clip();
  ctx.fillStyle = red;
  ctx.fillRect(x, y, width, height);
  ctx.drawImage(image, x + (width - w) / 2, y + (height - h) / 2, w, h);
  ctx.restore();
}
