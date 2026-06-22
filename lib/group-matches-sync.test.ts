import { describe, expect, it } from "vitest";
import { GROUP_STAGE_MATCHES } from "@/data/fixtures";
import { GROUP_MATCHES } from "../supabase/functions/sync-results/group-matches";

// Guardarraíl: el mapa embebido en la Edge Function (Deno) debe quedar SIEMPRE
// sincronizado con el fixture. Si alguien edita data/fixtures.ts y no regenera
// supabase/functions/sync-results/group-matches.ts, este test falla y avisa.
describe("group-matches.ts (Edge Function) sincronizado con el fixture", () => {
  it("coincide exactamente con GROUP_STAGE_MATCHES (id/home/away, en orden)", () => {
    const expected = GROUP_STAGE_MATCHES.map((m) => ({
      id: m.id,
      home: m.home,
      away: m.away,
    }));
    expect(GROUP_MATCHES).toEqual(expected);
  });
});
