import { describe, expect, it } from "vitest";
import { isAdminEmail } from "./admin";

describe("isAdminEmail", () => {
  it("acepta el email admin exacto", () => {
    expect(isAdminEmail("matias@x.com", "matias@x.com")).toBe(true);
  });

  it("es case-insensitive y tolera espacios", () => {
    expect(isAdminEmail("  Matias@X.com ", "matias@x.com")).toBe(true);
  });

  it("rechaza otro email", () => {
    expect(isAdminEmail("otro@x.com", "matias@x.com")).toBe(false);
  });

  it("rechaza si falta el email del usuario o el admin", () => {
    expect(isAdminEmail(undefined, "matias@x.com")).toBe(false);
    expect(isAdminEmail("matias@x.com", undefined)).toBe(false);
  });
});
