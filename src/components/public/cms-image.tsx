import Image from "next/image";
import { cn } from "@/lib/utils";

type Base = { src: string | null | undefined; alt: string; className?: string; sizes?: string; preload?: boolean };
type FillProps = Base & { fill: true; width?: never; height?: never };
type SizedProps = Base & { fill?: false; width: number; height: number };

export function isLocalSrc(src: string) {
  return src.startsWith("/") && !src.startsWith("//");
}

/**
 * CMS images: same-origin paths (/images/…, /media/<id>) go through next/image;
 * external http(s) URLs fall back to a plain lazy <img> (no remotePatterns needed). Anything else renders nothing.
 */
export function CmsImage(props: FillProps | SizedProps) {
  const { src, alt, className, sizes, preload } = props;
  if (!src) return null;
  if (isLocalSrc(src)) {
    return props.fill ? (
      <Image src={src} alt={alt} fill sizes={sizes ?? "100vw"} className={className} preload={preload} />
    ) : (
      <Image src={src} alt={alt} width={props.width} height={props.height} sizes={sizes} className={className} preload={preload} />
    );
  }
  if (!/^https?:\/\//i.test(src)) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading={preload ? "eager" : "lazy"}
      decoding="async"
      referrerPolicy="no-referrer"
      width={props.fill ? undefined : props.width}
      height={props.fill ? undefined : props.height}
      className={cn(props.fill && "absolute inset-0 size-full", className)}
    />
  );
}
