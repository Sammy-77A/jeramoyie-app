import { Card } from "@/components/ui";

/**
 * Shown while a page's data loads. Every protected screen starts with a
 * heading and a card, so a quiet skeleton in that shape makes the wait and the
 * arrival look like the same page rather than a blank flash.
 */
export default function AppLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <div className="space-y-3">
        <span className="sr-only">Loading…</span>
        <div className="h-7 w-48 animate-pulse bg-line" />
        <div className="h-4 w-72 animate-pulse bg-line" />
      </div>
      <Card>
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex gap-4">
              <div className="h-4 flex-1 animate-pulse bg-line" />
              <div className="h-4 w-24 animate-pulse bg-line" />
              <div className="h-4 w-16 animate-pulse bg-line" />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
