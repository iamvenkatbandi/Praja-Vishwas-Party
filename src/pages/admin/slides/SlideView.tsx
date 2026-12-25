import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { cx } from "../ui";
import { mountSlide, slideFonts, type SlideLang } from "./dom";

/** A frame as wide as its place, with a 1920 x 1080 slide host scaled into it. */
export function SlideFrame({ host, className = "", children }: { host: React.RefObject<HTMLDivElement | null>; className?: string; children?: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const fit = () => {
      if (host.current && frame.current) host.current.style.transform = `scale(${frame.current.clientWidth / 1920})`;
    };
    fit();
    const o = new ResizeObserver(fit);
    if (frame.current) o.observe(frame.current);
    return () => o.disconnect();
  }, [host]);
  return (
    <div ref={frame} className={cx("relative aspect-video w-full overflow-hidden", className)}>
      <div ref={host} className="absolute left-0 top-0 h-[1080px] w-[1920px] origin-top-left" />
      {children}
    </div>
  );
}

/** A slide to look at. */
export default function SlideView({ html, lang, page = 1, className }: { html: string; lang: SlideLang; page?: number; className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let live = true;
    const draw = () => live && host.current && mountSlide(host.current, html, lang, page);
    draw();
    if (!document.fonts.check('40px "Ramabhadra"', "ప్ర")) void slideFonts().then(draw);
    return () => {
      live = false;
    };
  }, [html, lang, page]);
  return <SlideFrame host={host} className={cx("pointer-events-none", className)} />;
}
