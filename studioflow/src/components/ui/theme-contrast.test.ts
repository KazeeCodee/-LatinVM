import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const stylesheet = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8");

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const c = parseInt(hex.slice(start, start + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

it.each([":root", ".dark"])("mantiene el contraste entre textos, campos y superficies en %s", (theme) => {
  const block = stylesheet.split(theme + " {")[1].split("}")[0];
  const colors = Object.fromEntries(Array.from(block.matchAll(/--([\w-]+): (#[0-9a-f]{6});/gi),
    ([, key, hex]) => [key, luminance(hex)]));
  function verify(foreground: string, background: string, min = 4.5) {
    const a = colors[foreground];
    const b = colors[background];
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    expect(ratio, foreground + " sobre " + background).toBeGreaterThanOrEqual(min);
  }
  for (const surface of ["background", "card", "field", "muted", "sidebar", "popover"]) {
    for (const text of ["foreground", "muted-foreground", "primary", "destructive"]) verify(text, surface);
  }
  verify("primary-foreground", "primary");
  verify("input", "field", 3);
  verify("ring", "card", 3);
});
