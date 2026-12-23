import { describe, expect, it } from "vitest";
import { formatConfidence, needsReview } from "@/lib/tickets/review";

const ticket = (ai_confidence: number | null, reviewed = false, category_id: string | null = "soporte") => ({
  category_id,
  ai_confidence,
  reviewed,
});

describe("needsReview", () => {
  it("con confianza 0,69 lleva la marca", () => {
    expect(needsReview(ticket(0.69))).toBe(true);
  });

  it("con 0,7 justo, no (el umbral es «menor que»)", () => {
    expect(needsReview(ticket(0.7))).toBe(false);
  });

  it("con confianza alta, no", () => {
    expect(needsReview(ticket(0.95))).toBe(false);
  });

  it("un ticket revisado no la lleva aunque la confianza sea baja", () => {
    expect(needsReview(ticket(0.3, true))).toBe(false);
  });

  it("un «Sin clasificar» no la lleva", () => {
    expect(needsReview(ticket(null, false, null))).toBe(false);
  });

  it("un ticket con categoría pero sin confianza tampoco", () => {
    expect(needsReview(ticket(null))).toBe(false);
  });
});

describe("formatConfidence", () => {
  it.each([
    [0.55, "55 %"],
    [0.695, "70 %"],
    [0, "0 %"],
    [1, "100 %"],
  ])("%s → %s", (value, text) => {
    expect(formatConfidence(value)).toBe(text);
  });
});
