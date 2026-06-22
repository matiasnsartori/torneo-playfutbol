"use client";

export default function ErrorBoundary({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center gap-6 px-6 text-center">
      <h1 className="font-display text-4xl uppercase">⚽ Oops</h1>
      <button
        type="button"
        onClick={reset}
        className="min-h-[44px] touch-manipulation rounded-xl bg-primary px-8 py-3 font-semibold text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        ↻ Retry
      </button>
    </main>
  );
}
