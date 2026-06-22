import { TEAM_ISO } from "@/data/team-iso";
import type { TeamCode } from "@/data/types";

/** Bandera del equipo como imagen (flagcdn). Decorativa: el nombre/código va al lado. */
export function Flag({ code, className = "" }: { code: TeamCode; className?: string }) {
  const iso = TEAM_ISO[code];
  if (!iso) return <span className={className}>{code}</span>;
  return (
    // Bandera de CDN externo (flagcdn), tamaño fijo: next/image es innecesario acá.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`https://flagcdn.com/h24/${iso}.png`}
      srcSet={`https://flagcdn.com/h48/${iso}.png 2x`}
      alt=""
      aria-hidden="true"
      width={24}
      height={18}
      loading="lazy"
      className={`inline-block h-[1.1em] w-auto rounded-[2px] align-[-0.15em] ${className}`}
    />
  );
}
