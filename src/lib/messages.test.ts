import { IntlMessageFormat } from "intl-messageformat";
import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import es from "../../messages/es.json";
import it_ from "../../messages/it.json";
import pl from "../../messages/pl.json";

// Every string exists in all four languages (CLAUDE.md, ADR-0004).
function keys(value: unknown, prefix = ""): string[] {
  if (typeof value !== "object" || value === null) return [prefix];
  return Object.entries(value).flatMap(([key, child]) => keys(child, prefix ? `${prefix}.${key}` : key));
}

describe("messages", () => {
  const italian = keys(it_).sort();

  it.each([
    ["en", en],
    ["pl", pl],
    ["es", es],
  ])("%s has the same keys as Italian", (_, messages) => {
    expect(keys(messages).sort()).toEqual(italian);
  });

  it("has no empty strings", () => {
    for (const messages of [it_, en, pl, es]) {
      for (const key of keys(messages)) {
        const value = key.split(".").reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], messages);
        expect(value, key).not.toBe("");
      }
    }
  });

  it.each([
    ["it", it_],
    ["en", en],
    ["pl", pl],
    ["es", es],
  ])("%s has valid ICU syntax", (locale, messages) => {
    for (const key of keys(messages)) {
      const value = key.split(".").reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], messages);
      expect(() => new IntlMessageFormat(value as string, locale), key).not.toThrow();
    }
  });
});
