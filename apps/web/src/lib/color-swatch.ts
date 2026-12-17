import type { CSSProperties } from "react";

const COLOR_HEX: Array<{ match: string; hex: string }> = [
  { match: "putih", hex: "#efe9dd" },
  { match: "hitam", hex: "#26221f" },
  { match: "black", hex: "#26221f" },
  { match: "navy", hex: "#25324f" },
  { match: "abu", hex: "#9b9995" },
  { match: "dusty blue", hex: "#7f9bb0" },
  { match: "terracotta", hex: "#b5613f" },
  { match: "khaki", hex: "#b39a72" },
  { match: "natural", hex: "#d8cbb3" },
  { match: "sage", hex: "#9ca68d" },
  { match: "indigo", hex: "#33456b" },
  { match: "krem", hex: "#e9dcc3" },
  { match: "biru", hex: "#45647f" },
  { match: "merah", hex: "#a64b3c" },
];

const DEFAULT_HEX = "#c9b69b";

export function resolveSwatchColor(colorName: string): string {
  const normalized = colorName.toLowerCase();
  const found = COLOR_HEX.find((entry) => normalized.includes(entry.match));
  return found?.hex ?? DEFAULT_HEX;
}

function isMotif(label: string): "kotak" | "floral" | null {
  const normalized = label.toLowerCase();
  if (normalized.includes("kotak")) {
    return "kotak";
  }
  if (normalized.includes("floral")) {
    return "floral";
  }
  return null;
}

/**
 * Renders a fabric preview purely with CSS gradients so the catalog stays
 * self-contained without product photography.
 */
export function getSwatchStyle(
  colorName: string,
  motifName?: string | null,
): CSSProperties {
  const base = resolveSwatchColor(colorName);
  const motif = isMotif(`${colorName} ${motifName ?? ""}`);

  if (motif === "kotak") {
    return {
      backgroundColor: base,
      backgroundImage: `repeating-conic-gradient(from 0deg, ${base} 0% 25%, color-mix(in oklch, ${base} 62%, #1c1917) 0% 50%)`,
      backgroundSize: "22px 22px",
    };
  }

  if (motif === "floral") {
    const accent =
      base === "#e9dcc3" ? "#a64b3c" : "#efe9dd";
    return {
      backgroundColor: base,
      backgroundImage: `radial-gradient(circle at 22% 28%, ${accent} 0 3px, transparent 3.5px), radial-gradient(circle at 68% 62%, ${accent} 0 2.2px, transparent 2.8px), radial-gradient(circle at 46% 82%, ${accent} 0 1.8px, transparent 2.4px), repeating-linear-gradient(45deg, rgb(255 255 255 / 0.08) 0 2px, transparent 2px 7px)`,
      backgroundSize: "34px 34px, 28px 28px, 40px 40px, auto",
    };
  }

  return {
    backgroundColor: base,
    backgroundImage: `repeating-linear-gradient(45deg, rgb(255 255 255 / 0.1) 0 2px, transparent 2px 8px), linear-gradient(135deg, color-mix(in oklch, ${base} 88%, white), ${base})`,
  };
}

export function getSwatchDotStyle(colorName: string): CSSProperties {
  return { backgroundColor: resolveSwatchColor(colorName) };
}
