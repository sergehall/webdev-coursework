import { createRequire } from "node:module";

import { describe, expect, it } from "vitest";

type Locator = { name: string; reference: string };

// Yarn PnP includes transitive dependencies across both workspaces.
const pnp: { getAllLocators(): Locator[] } = createRequire(import.meta.url)(
  "pnpapi"
);

function needsReview({ name, reference }: Locator): boolean {
  if (name !== "next" && name !== "eslint-config-next" && name !== "pdfkit") {
    return false;
  }

  // Only accept stable npm releases automatically. Review patches separately.
  const version = /^(?:virtual:[^#]+#)?npm:(\d+\.\d+\.\d+)$/.exec(
    reference
  )?.[1];
  if (!version) return true;

  const compare = (limit: string) =>
    version.localeCompare(limit, "en", { numeric: true });
  return name === "pdfkit" ? compare("0.21.0") <= 0 : compare("16.5.3") < 0;
}

describe("Next.js version floor and PDFKit CVE-2026-151173", () => {
  it("checks every installed version, including development dependencies", () => {
    const installed = pnp.getAllLocators();
    expect(installed.length).toBeGreaterThan(0);
    expect(installed.filter(needsReview)).toEqual([]);
  });

  it.each([
    ["next", "npm:16.5.2", true],
    ["next", "virtual:abc#npm:16.5.3", false],
    ["next", "npm:16.5.3-canary.1", true],
    ["eslint-config-next", "npm:16.5.10", false],
    ["@vercel/next", "npm:4.17.4", false],
    ["pdfkit", "npm:0.9.0", true],
    ["pdfkit", "npm:0.21.0", true],
    ["pdfkit", "npm:0.22.0", false],
  ] as const)("checks %s at %s", (name, reference, expected) => {
    expect(needsReview({ name, reference })).toBe(expected);
  });
});
