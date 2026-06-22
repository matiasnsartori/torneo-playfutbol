"use client";

import { useState } from "react";
import type { ReactNode } from "react";

const TABS = [
  { id: "posiciones", label: "Posiciones" },
  { id: "fixture", label: "Fixture" },
  { id: "eliminatorias", label: "Eliminatorias" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function TournamentTabs({
  posiciones,
  fixture,
  eliminatorias,
}: {
  posiciones: ReactNode;
  fixture: ReactNode;
  eliminatorias: ReactNode;
}) {
  const [tab, setTab] = useState<TabId>("posiciones");

  const panels: Record<TabId, ReactNode> = { posiciones, fixture, eliminatorias };

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6">
      <div role="tablist" aria-label="Secciones" className="mb-4 flex gap-2 border-b border-border">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
            onKeyDown={(e) => {
              const idx = TABS.findIndex((x) => x.id === tab);
              if (e.key === "ArrowRight") setTab(TABS[(idx + 1) % TABS.length].id);
              if (e.key === "ArrowLeft") setTab(TABS[(idx - 1 + TABS.length) % TABS.length].id);
            }}
            className={`px-3 py-2 text-sm ${
              tab === t.id ? "border-b-2 border-primary font-semibold" : "text-muted-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {panels[tab]}
    </main>
  );
}
