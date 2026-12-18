import type { ImgHTMLAttributes } from "react";

/** Plain <img> with the `priority` hint mapped to eager loading. */
export default function Image({ priority, ...rest }: ImgHTMLAttributes<HTMLImageElement> & { priority?: boolean; alt: string }) {
  return <img loading={priority ? "eager" : "lazy"} decoding="async" fetchPriority={priority ? "high" : undefined} {...rest} />;
}
