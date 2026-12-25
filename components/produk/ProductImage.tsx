"use client";

import { useEffect, useState } from "react";
import Image, { type ImageProps } from "next/image";

type ProductImageProps = Omit<ImageProps, "src" | "alt"> & {
  src: string;
  alt: string;
};

const FALLBACK_SRC = "/product-placeholder.svg";

/** Gambar lokal dioptimasi Next.js; URL eksternal dan SVG dimuat langsung browser (hindari timeout/kegagalan optimizer). */
export default function ProductImage({
  src,
  alt,
  className,
  onError,
  ...props
}: ProductImageProps) {
  const [currentSrc, setCurrentSrc] = useState(src || FALLBACK_SRC);

  useEffect(() => {
    setCurrentSrc(src || FALLBACK_SRC);
  }, [src]);

  const isExternal =
    currentSrc.startsWith("http://") || currentSrc.startsWith("https://");
  const isSvg = currentSrc.toLowerCase().split("?")[0].endsWith(".svg");

  return (
    <Image
      src={currentSrc}
      alt={alt}
      className={className}
      unoptimized={isExternal || isSvg}
      onError={(event) => {
        if (currentSrc !== FALLBACK_SRC) setCurrentSrc(FALLBACK_SRC);
        onError?.(event);
      }}
      {...props}
    />
  );
}
