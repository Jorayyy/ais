"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

export type SceneItem = {
  statement: string;
  image: string;
  alt: string;
};

const slotClass = [
  "right-[5vw] top-[15%] aspect-[4/5] w-[44vw] max-w-[200px] md:bottom-[10%] md:left-[8vw] md:top-auto md:right-auto md:w-[clamp(150px,17vw,250px)]",
  "right-[5vw] top-[15%] aspect-square w-[44vw] max-w-[200px] md:left-auto md:right-[8vw] md:top-[46%] md:w-[clamp(170px,20vw,280px)]",
];

export function StayScene({
  items,
  background,
}: {
  items: SceneItem[];
  background: { image: string; alt: string };
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = section.getBoundingClientRect();
      const scrollable = rect.height - window.innerHeight;
      if (scrollable <= 0) {
        setActive(0);
        return;
      }
      const progress = Math.min(0.9999, Math.max(0, -rect.top / scrollable));
      setActive(Math.floor(progress * items.length));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [items.length]);

  return (
    <section ref={sectionRef} id="stay" aria-labelledby="stay-heading" className="relative h-[340vh] bg-navy-950">
      <div className="sticky top-0 h-svh overflow-hidden">
        <Image
          src={background.image}
          alt={background.alt}
          fill
          sizes="100vw"
          className="promo-drift object-cover object-center"
        />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-navy-950/70" />

        <div className="pointer-events-none relative z-10 flex h-full flex-col justify-end px-[5vw] pb-[9vh] md:justify-start md:pt-[9vh]">
          <ol className="flex flex-col gap-2.5 md:items-center">
            {items.map((item, index) => {
              const tone = index === active ? "text-cream-50" : "text-cream-200";
              return (
                <li key={item.statement}>
                  {index === 0 ? (
                    <h2
                      id="stay-heading"
                      className={`font-display text-lg leading-snug transition-colors duration-300 ${tone}`}
                    >
                      {item.statement}
                    </h2>
                  ) : (
                    <p
                      className={`font-display text-lg leading-snug transition-colors duration-300 ${tone}`}
                    >
                      {item.statement}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
        </div>

        {items.map((item, index) => (
          <div
            key={item.image + index}
            aria-hidden={index !== active}
            className={`pointer-events-none absolute overflow-hidden transition-all duration-500 ${
              slotClass[index % slotClass.length]
            } ${index === active ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"}`}
          >
            <Image
              src={item.image}
              alt={item.alt}
              fill
              sizes="(min-width: 768px) 24vw, 44vw"
              className="object-cover"
            />
          </div>
        ))}
      </div>
    </section>
  );
}
