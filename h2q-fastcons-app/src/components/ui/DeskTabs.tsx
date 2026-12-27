"use client";

import { useState } from "react";

export function DeskTabs({ tabs, children, initial = 0, onTab }: { tabs: string[]; children: React.ReactNode[]; initial?: number; onTab?: (at: number, label: string) => void }) {
  const [index, setIndex] = useState(initial);
  return (
    <div>
      <div role="tablist" className="desk-tabs">
        {tabs.map((label, at) => (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={index === at}
            className={index === at ? "is-on" : ""}
            onClick={() => {
              setIndex(at);
              onTab?.(at, label);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {children.map((child, at) => (
        <div key={tabs[at]} role="tabpanel" hidden={index !== at} className="mt-3">
          {child}
        </div>
      ))}
    </div>
  );
}
