import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { legacyFn } from "./legacy-eval";

// Runs the pricing rules shipped with the app, not a copy of them.
const source = readFileSync("public/legacy/plans/pricing.js", "utf8").replace("export {pricing};", "");
const call = (name: string, ...args: unknown[]) => legacyFn(["window"], `${source};return window.__pricing[${JSON.stringify(name)}];`, [{}])(...args);
const subscriptions = legacyFn(["window"], `${source};return ()=>window.__pricing.SUBSCRIPTIONS.map(s=>[s.id,s.cents,Boolean(s.best)]);`, [{}])();

describe("Plans and extra diaries", () => {
  it("charges 2,00 € monthly, 10,99 € semiannually and 19,99 € yearly, with yearly as best value", () => {
    expect(subscriptions).toEqual([["monthly", 200, false], ["semiannual", 1099, false], ["annual", 1999, true]]);
  });

  it("prices extra diaries at 2,00 € each (3 for 4,00 €) with every third one free", () => {
    expect([1, 2, 3, 4, 5, 6].map(n => call("extraCents", n))).toEqual([200, 400, 400, 600, 800, 800]);
    expect([1, 2, 3, 4, 5, 6].map(n => call("extraSavingCents", n))).toEqual([0, 0, 200, 200, 200, 400]);
    expect(call("euro", 200)).toBe("2,00 €");
  });

  it("sells +5, +10 and +20 GB for 2,50 €, 5,00 € and 10,00 € a month", () => {
    expect([5, 10, 20].map(gb => call("storagePack", gb))).toEqual([{ gb: 5, cents: 250 }, { gb: 10, cents: 500 }, { gb: 20, cents: 1000 }]);
    expect(call("storagePack", 30)).toBeNull();
  });

  it("allows 1 diary on the free plan and 10 on Pro, plus purchased extras", () => {
    expect(call("diaryLimit", "free", 0)).toBe(1);
    expect(call("diaryLimit", "pro", 0)).toBe(10);
    expect(call("diaryLimit", "pro", 3)).toBe(13);
  });

  it("stops the 2nd diary on the free plan and the 11th on Pro", () => {
    expect(call("limitNotice", { plan: "free", extra: 0 }, 0)).toBeNull();
    expect(call("limitNotice", { plan: "free", extra: 0 }, 1)).toMatchObject({ plan: "free", limit: 1 });
    expect(call("limitNotice", { plan: "pro", extra: 0 }, 9)).toBeNull();
    expect(call("limitNotice", { plan: "pro", extra: 0 }, 10)).toMatchObject({ plan: "pro", limit: 10 });
  });
});
