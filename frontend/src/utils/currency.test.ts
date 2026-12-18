import { describe, expect, it } from "vitest";
import { calcListPrice, formatARS } from "./currency";

describe("currency utils", () => {
  it("formats numeric and string ARS prices", () => {
    expect(formatARS(155650)).toBe("$155.650");
    expect(formatARS("25000.4")).toBe("$25.000");
    expect(formatARS("invalid")).toBe("$0");
  });

  it("calculates +12% reference list price", () => {
    expect(calcListPrice(100000)).toBe(112000);
    expect(calcListPrice("50000")).toBe(56000);
    expect(calcListPrice("NaN")).toBe(0);
  });
});
