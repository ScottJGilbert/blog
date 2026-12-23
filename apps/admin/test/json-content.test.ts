import { describe, expect, it } from "vitest";
import { checkContentJson, formatContentJson } from "../src/features/editor/json-content";

const text = { type: "text", version: 1, text: "Hi", detail: 0, format: 0, mode: "normal", style: "" };
const block = (type: string) => ({ type, version: 1, children: [text], direction: null, format: "", indent: 0 });
const doc = (...children: unknown[]) => ({ root: { type: "root", version: 1, children, direction: null, format: "", indent: 0 } });
const good = doc(block("paragraph"));

describe("checkContentJson", () => {
  it.each([
    ["plain state", JSON.stringify(good)],
    ["escaped JSON string", JSON.stringify(JSON.stringify(good))],
    [".lexical export", JSON.stringify({ editorState: good, lastSaved: 1, source: "Playground", version: "0.40.0" })],
  ])("accepts %s", (_name, input) => {
    expect(checkContentJson(input)).toEqual({ content: good, errors: [], warnings: [] });
  });

  it.each([
    ["a syntax error", '{"root": ', "invalid-json", "$"],
    ["a missing root", "{}", "invalid-root", "$"],
    ["null", "null", "invalid-root", "$"],
    ["an unknown node type", JSON.stringify(doc(block("paragraf"))), "unknown-node-type", "root.children[0]"],
    ["an empty root", JSON.stringify(doc()), "invalid-root", "root.children"],
  ])("blocks %s", (_name, input, code, path) => {
    const r = checkContentJson(input);
    expect(r.content).toBeNull();
    expect(r.errors).toEqual([expect.objectContaining({ code, path })]);
  });

  it("keeps other warnings non-blocking", () => {
    const r = checkContentJson(JSON.stringify(doc(text)));
    expect(r.content).not.toBeNull();
    expect(r.errors).toEqual([]);
    expect(r.warnings.length).toBeGreaterThan(0);
  });
});

describe("formatContentJson", () => {
  it("indents and unwraps", () => {
    expect(formatContentJson(JSON.stringify(JSON.stringify(good)))).toBe(JSON.stringify(good, null, 2));
  });
  it("returns null for invalid JSON", () => {
    expect(formatContentJson("{nope")).toBeNull();
  });
});
