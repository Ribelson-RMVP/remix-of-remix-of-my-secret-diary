import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { legacyFn } from "./legacy-eval";

const source = readFileSync("public/legacy/extras/rules.js", "utf8");
const call = (name: string, ...args: unknown[]) =>
  legacyFn(["window"], `${source};return window.__updates[${JSON.stringify(name)}];`, [{}])(...args);
const release = (version: string, force: boolean) => ({ version, download_url: "https://drive.google.com/x", notes: "", force_update: force });

describe("App update notice", () => {
  it("compares versions part by part", () => {
    expect(call("compare", "1.10.0", "1.9.9")).toBe(1);
    expect(call("compare", "1.0", "1.0.0")).toBe(0);
  });
  it("offers the Drive link to an older app when old versions are not locked", () => {
    expect(call("state", "1.0.0", release("1.1.0", false))).toBe("optional");
  });
  it("locks an older app when the administrator locks old versions", () => {
    expect(call("state", "1.0.0", release("1.1.0", true))).toBe("locked");
  });
  it("never blocks an app that already has the published version", () => {
    expect(call("state", "1.1.0", release("1.1.0", true))).toBe("none");
  });
});
