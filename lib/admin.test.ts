import { describe, it, expect } from "vitest";
import { isAdminEmail } from "./admin";

describe("isAdminEmail", () => {
  const list = "sartorinmatias@gmail.com, Sartoridbz@gmail.com";

  it("acepta cualquiera de la lista (case/trim insensible)", () => {
    expect(isAdminEmail("sartorinmatias@gmail.com", list)).toBe(true);
    expect(isAdminEmail("SARTORIDBZ@gmail.com", list)).toBe(true);
    expect(isAdminEmail("  sartoridbz@gmail.com ", list)).toBe(true);
  });

  it("rechaza fuera de la lista o vacíos", () => {
    expect(isAdminEmail("otro@gmail.com", list)).toBe(false);
    expect(isAdminEmail(undefined, list)).toBe(false);
    expect(isAdminEmail("sartorinmatias@gmail.com", undefined)).toBe(false);
    expect(isAdminEmail("sartorinmatias@gmail.com", "")).toBe(false);
  });
});
