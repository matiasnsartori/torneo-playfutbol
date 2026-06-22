"use client";

import { useCallback, useEffect, useState } from "react";
import type { TeamCode } from "@/data/types";
import { createClient } from "@/lib/supabase/client";

const STORAGE_KEY = "mundial-hoy:favorite-team";

export function useFavoriteTeam() {
  const [team, setTeamState] = useState<TeamCode | null>(null);
  const supabase = createClient();

  // 1) Lectura inicial desde localStorage (anónimo).
  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored) setTeamState(stored as TeamCode);
  }, []);

  // 2) Al loguearse: la DB gana; si está vacía, adopta el de localStorage.
  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange(async (_e, session) => {
      if (!session?.user) return;
      const local = window.localStorage.getItem(STORAGE_KEY) as TeamCode | null;
      const { data } = await supabase
        .from("profiles")
        .select("favorite_team")
        .eq("id", session.user.id)
        .maybeSingle();

      const dbTeam = (data?.favorite_team ?? null) as TeamCode | null;
      if (dbTeam) {
        window.localStorage.setItem(STORAGE_KEY, dbTeam);
        setTeamState(dbTeam);
      } else if (local) {
        await supabase.from("profiles").upsert({ id: session.user.id, favorite_team: local });
        setTeamState(local);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [supabase]);

  const setTeam = useCallback(
    async (next: TeamCode | null) => {
      setTeamState(next);
      if (next) window.localStorage.setItem(STORAGE_KEY, next);
      else window.localStorage.removeItem(STORAGE_KEY);

      const { data } = await supabase.auth.getUser();
      if (data.user) {
        await supabase
          .from("profiles")
          .upsert({ id: data.user.id, favorite_team: next, updated_at: new Date().toISOString() });
      }
    },
    [supabase],
  );

  return { team, setTeam };
}
