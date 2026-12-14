"use client";

import Image, { type ImageProps } from "next/image";
import { useEffect, useRef, useState } from "react";

// A TMDB image that fades in when it arrives instead of popping in. Only an opacity change, which the
// browser does on the graphics card: nothing to slow the page down. Without JavaScript, or when the image
// is already there (from the cache), it is simply visible.
export function FadeImage({ className = "", alt, style, ...props }: ImageProps) {
  const ref = useRef<HTMLImageElement>(null);
  const [state, setState] = useState<"shown" | "waiting" | "loaded">("shown");
  useEffect(() => {
    const image = ref.current;
    if (image && !image.complete) setState("waiting");
  }, []);
  return (
    <Image
      ref={ref}
      alt={alt}
      {...props}
      onLoad={() => setState((current) => (current === "waiting" ? "loaded" : current))}
      // Inline, so it wins over an opacity the caller's classes set (a faded backdrop, for example).
      style={state === "waiting" ? { ...style, opacity: 0 } : style}
      className={`${className} transition-opacity duration-500 ease-out motion-reduce:transition-none`}
    />
  );
}
