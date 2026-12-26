"use client";

import { useId, useState, type CSSProperties } from "react";

export type FaqItem = {
  topic: string;
  question: string;
  answer: string;
};

export function FaqCards({ items }: { items: FaqItem[] }) {
  const [open, setOpen] = useState(0);
  const baseId = useId();

  return (
    <div className="pr-faq">
      {items.map((item, index) => {
        const isOpen = open === index;
        const panelId = `${baseId}-panel-${index}`;
        return (
          <div
            key={item.topic}
            className="pr-faq-item"
            data-reveal
            data-reveal-delay={String(index * 60)}
            style={{ "--tab-x": `calc(var(--tab-step) * ${index})` } as CSSProperties}
          >
            <div
              className={`pr-faq-card ${isOpen ? "is-open" : ""} ${
                index % 2 === 0 ? "bg-brass-400 text-navy-950" : "bg-navy-900 text-cream-50"
              }`}
            >
              <button
                type="button"
                className="pr-faq-tab"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpen(index)}
              >
                {item.topic}
              </button>
              <button
                type="button"
                className="pr-faq-q"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpen(index)}
              >
                {item.question}
              </button>
              <div id={panelId} hidden={!isOpen} className="pr-faq-a">
                <p className="max-w-[50ch] text-base leading-relaxed">{item.answer}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
