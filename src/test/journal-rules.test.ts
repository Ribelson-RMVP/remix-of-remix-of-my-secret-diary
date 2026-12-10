import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { legacyFn } from "./legacy-eval";

// Runs the tag, mood and inactivity rules shipped with the app, not a copy of them.
const source = readFileSync("public/legacy/extras/rules.js", "utf8");
const call = (group: string, name: string, ...args: unknown[]) =>
  legacyFn(["window"], `${source};return window[${JSON.stringify(group)}][${JSON.stringify(name)}];`, [{}])(...args);

describe("Tags written in the text", () => {
  it("reads #Viagem and #Família from an entry, once each", () => {
    expect(call("__tags", "find", "Fomos a Lisboa #Viagem com a #Família. #viagem")).toEqual(["Viagem", "Família"]);
  });

  it("ignores numbers, links and e-mail fragments", () => {
    expect(call("__tags", "find", "Quarto #12, ver https://a.pt/x#topo e a#b")).toEqual([]);
  });

  it("finds an entry by tag whatever the accents or capitals", () => {
    expect(call("__tags", "has", "Jantar #Família", call("__tags", "key", "#familia"))).toBe(true);
    expect(call("__tags", "has", "Jantar em família", "familia")).toBe(false);
  });

  it("turns what is typed in the tag field into tags", () => {
    expect(call("__tags", "parseInput", "viagem, #Família  mar!, 2024, viagem")).toEqual(["viagem", "Família", "mar"]);
  });

  it("adds new tags after the text and gives them back when editing", () => {
    const body = call("__tags", "join", "Dia de praia #mar", ["mar", "verão"]);
    expect(body).toBe("Dia de praia #mar\n\n#verão");
    expect(call("__tags", "split", body)).toEqual({ text: "Dia de praia", tags: ["mar", "verão"] });
    expect(call("__tags", "split", "Sem etiquetas")).toEqual({ text: "Sem etiquetas", tags: [] });
  });

  it("lists the most used tags first", () => {
    expect(call("__tags", "count", ["#mar #Viagem", "#viagem", "nada"])).toEqual([
      { key: "viagem", label: "Viagem", n: 2 },
      { key: "mar", label: "mar", n: 1 },
    ]);
  });
});

describe("Mood by month", () => {
  const entries = [
    { mood: "Feliz", at: "2026-12-02T10:00:00" },
    { mood: "Feliz", at: "2026-12-05T10:00:00" },
    { mood: "Saudades", at: "2026-12-07T10:00:00" },
    { mood: "Tranquilo", at: "2026-10-20T10:00:00" },
    { mood: "Feliz", at: "2025-01-01T10:00:00" },
  ];
  const rows = call("__moods", "moodMonths", entries, 3, new Date(2026, 11, 9));

  it("counts each month and names its most frequent mood", () => {
    expect(rows).toMatchObject([
      { ym: "2026-10", total: 1, top: "Tranquilo" },
      { ym: "2026-11", total: 0, top: null },
      { ym: "2026-12", total: 2 + 1, top: "Feliz", counts: { Feliz: 2, Saudades: 1 } },
    ]);
  });

  it("sums the period, leaving out entries older than it", () => {
    expect(call("__moods", "moodTotals", rows)).toEqual({
      total: 4,
      list: [
        { mood: "Feliz", n: 2, pct: 50 },
        { mood: "Saudades", n: 1, pct: 25 },
        { mood: "Tranquilo", n: 1, pct: 25 },
      ],
    });
  });
});

describe("Lock after inactivity", () => {
  it("offers never, 1, 5 and 15 minutes and uses 5 when nothing was chosen", () => {
    expect(call("__idle", "idleMinutes", null)).toBe(5);
    expect(call("__idle", "idleMinutes", "15")).toBe(15);
    expect(call("__idle", "idleMinutes", "0")).toBe(0);
    expect(call("__idle", "idleMinutes", "7")).toBe(5);
  });

  it("locks only once the chosen time has passed, and never when turned off", () => {
    expect(call("__idle", "idleDue", 5, 0, 5 * 60000 - 1)).toBe(false);
    expect(call("__idle", "idleDue", 5, 0, 5 * 60000)).toBe(true);
    expect(call("__idle", "idleDue", 0, 0, 99 * 60000)).toBe(false);
  });
});

const bio = (name: string, ...args: unknown[]) => call("__bio", name, ...args);

describe("Unlocking with fingerprint or face", () => {

  it("offers biometrics only with a saved code, the option on and a matching sensor", () => {
    const setting = bio("bioSetting", JSON.stringify({ kind: "native" }));
    expect(bio("bioOffer", true, setting, "native")).toBe(true);
    expect(bio("bioOffer", false, setting, "native")).toBe(false);
    expect(bio("bioOffer", true, null, "native")).toBe(false);
    expect(bio("bioOffer", true, setting, null)).toBe(false);
    expect(bio("bioOffer", true, setting, "webauthn")).toBe(false);
  });

  it("ignores a damaged or incomplete saved setting", () => {
    expect(bio("bioSetting", "{oops")).toBe(null);
    expect(bio("bioSetting", JSON.stringify({ kind: "webauthn" }))).toBe(null);
    expect(bio("bioSetting", JSON.stringify({ kind: "other" }))).toBe(null);
    expect(bio("bioSetting", null)).toBe(null);
  });
});

describe("Audio and video limits by plan", () => {
  const MB = 1024 * 1024;
  it("stops audio over 5 minutes on the free plan and over 1 hour on Pro", () => {
    expect(call("__media", "refusal", { pro: false, type: "audio/mpeg", size: MB, duration: 300 })).toBeNull();
    expect(call("__media", "refusal", { pro: false, type: "audio/mpeg", size: MB, duration: 301 })).toMatch(/5 minutos/);
    expect(call("__media", "refusal", { pro: true, type: "audio/mpeg", size: MB, duration: 3600 })).toBeNull();
    expect(call("__media", "refusal", { pro: true, type: "audio/mpeg", size: MB, duration: 3601 })).toMatch(/1 hora/);
  });

  it("stops video over 50 MB on the free plan and over 1 GB on Pro", () => {
    expect(call("__media", "refusal", { pro: false, type: "video/mp4", size: 50 * MB, duration: null })).toBeNull();
    expect(call("__media", "refusal", { pro: false, type: "video/mp4", size: 51 * MB, duration: null })).toMatch(/50 MB/);
    expect(call("__media", "refusal", { pro: true, type: "video/mp4", size: 1024 * MB, duration: null })).toBeNull();
    expect(call("__media", "refusal", { pro: true, type: "video/mp4", size: 1025 * MB, duration: null })).toMatch(/1 GB/);
  });

  it("limits photos and documents to 50 MB free and 1 GB pro", () => {
    expect(call("__media", "refusal", { pro: false, type: "image/jpeg", size: 50 * MB, duration: null })).toBeNull();
    expect(call("__media", "refusal", { pro: false, type: "application/pdf", size: 51 * MB, duration: null })).toMatch(/50 MB/);
    expect(call("__media", "refusal", { pro: true, type: "image/jpeg", size: 1024 * MB, duration: null })).toBeNull();
    expect(call("__media", "refusal", { pro: true, type: "image/jpeg", size: 1025 * MB, duration: null })).toMatch(/1 GB/);
  });

  it("limits free plan audio files to 10 MB", () => {
    expect(call("__media", "refusal", { pro: false, type: "audio/webm", size: 10 * MB, duration: 60 })).toBeNull();
    expect(call("__media", "refusal", { pro: false, type: "audio/webm", size: 11 * MB, duration: 60 })).toMatch(/10 MB/);
    expect(call("__media", "refusal", { pro: true, type: "audio/webm", size: 11 * MB, duration: 60 })).toBeNull();
  });

  it("never refuses audio whose length cannot be read", () => {
    expect(call("__media", "refusal", { pro: false, type: "audio/webm", size: MB, duration: Infinity })).toBeNull();
  });

  it("names a file kept only in the cloud with its kind and size", () => {
    expect(call("__media", "downloadLabel", "Foto", 2.5 * MB)).toBe("☁️ Baixar foto (2,5 MB)");
    expect(call("__media", "downloadLabel", "Outro", 2048)).toBe("☁️ Baixar ficheiro (2 KB)");
  });
});
