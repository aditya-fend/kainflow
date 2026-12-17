import { describe, expect, it } from "vitest";
import {
  formatDateTime,
  formatMeters,
  formatRupiah,
  formatSignedMeters,
} from "./format";

describe("format helpers", () => {
  it("formats Rupiah as IDR without decimals", () => {
    expect(formatRupiah(25000)).toMatch(/^Rp[\u00a0 ]25\.000$/);
    expect(formatRupiah(0)).toMatch(/^Rp[\u00a0 ]0$/);
  });

  it("formats meters and signed ledger deltas", () => {
    expect(formatMeters(1250)).toBe("1.250 m");
    expect(formatSignedMeters(-3)).toBe("−3 m");
    expect(formatSignedMeters(5)).toBe("+5 m");
    expect(formatSignedMeters(0)).toBe("0 m");
  });

  it("formats dates in Asia/Jakarta and handles invalid input", () => {
    const formatted = formatDateTime("2026-12-18T00:00:00.000Z");
    expect(formatted).toContain("18 Des 2026");
    expect(formatted).toContain("07.00");
    expect(formatted.endsWith("WIB")).toBe(true);
    expect(formatDateTime("bukan-tanggal")).toBe("-");
  });
});
