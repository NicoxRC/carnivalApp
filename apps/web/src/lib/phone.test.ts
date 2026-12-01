import { describe, expect, it } from "vitest";

import { normalizePhone } from "@/lib/phone";

describe("normalizePhone", () => {
  it("reads a Colombian mobile however it is typed", () => {
    for (const typed of ["3001234567", "300 123 4567", "300-123-4567", "(300) 123.4567", "573001234567", "+57 300 123 4567", "0057 3001234567"]) {
      expect(normalizePhone(typed)).toBe("+573001234567");
    }
  });

  it("keeps other countries' codes", () => {
    expect(normalizePhone("+1 415 555 0100")).toBe("+14155550100");
    expect(normalizePhone("+593 99 123 4567")).toBe("+593991234567");
  });

  it("rejects what is not a number, the same as the backend", () => {
    for (const typed of ["", "300123456", "30012345678", "2001234567", "+57 601 234 5678", "+0123456789", "+1234567", "+1234567890123456", "300abc4567"]) {
      expect(normalizePhone(typed)).toBeNull();
    }
  });
});
