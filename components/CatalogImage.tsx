import Image, { type ImageProps } from "next/image";

// Only send local paths through Next's optimizer. Admin-supplied external
// images can come from hosts outside the configured remotePatterns.
export default function CatalogImage({ src, unoptimized, ...props }: ImageProps) {
  const local = typeof src !== "string" || (src.startsWith("/") && !src.startsWith("//"));
  return <Image {...props} src={src} unoptimized={unoptimized || !local} />;
}
