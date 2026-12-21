"use client";

import { btnBrassClass } from "./ui";

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className={btnBrassClass}>
      Print receipt
    </button>
  );
}
