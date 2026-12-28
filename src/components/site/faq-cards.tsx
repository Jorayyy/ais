"use client";

import { Plus } from "lucide-react";
import { useId, useState } from "react";

export type FaqItem = {
  topic: string;
  question: string;
  answer: string;
};

export function FaqCards({ items }: { items: FaqItem[] }) {
  const [open, setOpen] = useState<number | null>(0);
  const baseId = useId();

  return (
    <div className="flex max-w-[68rem] flex-col gap-3">
      {items.map((item, index) => {
        const isOpen = open === index;
        const panelId = `${baseId}-panel-${index}`;
        const brass = index % 2 === 0;
        return (
          <div
            key={index}
            data-reveal
            data-reveal-delay={String(index * 60)}
            className={brass ? "bg-brass-400 text-navy-950" : "bg-navy-900 text-cream-50"}
          >
            <h3>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpen(isOpen ? null : index)}
                className={`flex w-full items-start justify-between gap-6 px-5 py-5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 md:px-8 md:py-6 ${
                  brass ? "focus-visible:outline-navy-900" : "focus-visible:outline-cream-50"
                }`}
              >
                <span className="flex flex-col gap-1">
                  <span className="text-[12px] font-semibold uppercase tracking-[0.14em] opacity-80 md:text-[13px]">
                    {item.topic}
                  </span>
                  <span className="text-[19px] font-medium leading-snug md:text-[21px]">
                    {item.question}
                  </span>
                </span>
                <Plus
                  aria-hidden="true"
                  className={`mt-0.5 size-5 shrink-0 transition-transform duration-200 ${
                    isOpen ? "rotate-45" : ""
                  }`}
                />
              </button>
            </h3>
            <div id={panelId} hidden={!isOpen} className="px-5 pb-6 md:px-8 md:pb-8">
              <p className="max-w-[65ch] text-base leading-relaxed">{item.answer}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
