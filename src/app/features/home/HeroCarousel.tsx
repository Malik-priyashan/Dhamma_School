"use client";

import Image from "next/image";
import { useState, useEffect } from "react";

export default function HeroCarousel({ images }: { images: string[] }) {
  const [index, setIndex] = useState(0);
  const [loadOtherSlides, setLoadOtherSlides] = useState(false);

  useEffect(() => {
    if (images.length < 2) return;
    // Let the first, visible image finish loading before requesting the slides
    // behind it. The carousel does not advance for another four seconds.
    const id = window.setTimeout(() => setLoadOtherSlides(true), 1000);
    return () => window.clearTimeout(id);
  }, [images.length]);

  useEffect(() => {
    if (images.length < 2) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % images.length), 4000);
    return () => clearInterval(id);
  }, [images.length]);

  return (
    <div className="w-full relative overflow-hidden h-screen bg-neutral-900">
      <div className="relative w-full h-full">
        {images.map((src, i) => (i === 0 || loadOtherSlides) && (
          <div
            key={src}
            className={`absolute inset-0 transition-opacity duration-700 ${i === index % images.length ? 'opacity-100' : 'opacity-0'}`}>
            <Image
              src={src}
              alt={`slide-${i}`}
              fill
              sizes="100vw"
              className="object-cover"
              preload={i === 0}
              loading={i === 0 ? undefined : "lazy"}
            />
            <div className="absolute inset-0 bg-black/60" />
          </div>
        ))}
      </div>

    </div>
  );
}
