import type { LexicalContent } from "@blog/shared";
// The `/parse` entry point, not the package index: the index also pulls in the renderers and KaTeX.
import { validateContent, type ContentIssue } from "@blog/content/parse";

/**
 * Parses Lexical JSON in the shapes people actually have: the state itself, the state as an escaped JSON string, or
 * a `.lexical` file from the editor's own Export button (`{ editorState, source, version }`). Throws on bad syntax.
 */
function parseState(text: string): unknown {
  let value: unknown = JSON.parse(text);
  if (typeof value === "string") value = JSON.parse(value);
  if (value !== null && typeof value === "object" && !("root" in value) && "editorState" in value) value = value.editorState;
  return value;
}

/** Indented JSON with wrappers removed, or null when `text` is not valid JSON. */
export function formatContentJson(text: string): string | null {
  try {
    return JSON.stringify(parseState(text), null, 2);
  } catch {
    return null;
  }
}

export interface ContentCheck {
  /** The parsed document; null when there are errors. */
  content: LexicalContent | null;
  errors: ContentIssue[];
  warnings: ContentIssue[];
}

/** Server-side validation plus what only the visual editor rejects: unknown node types and an empty root. */
export function checkContentJson(text: string): ContentCheck {
  let value: unknown;
  try {
    value = parseState(text);
  } catch (e) {
    return { content: null, errors: [{ code: "invalid-json", message: (e as Error).message, path: "$" }], warnings: [] };
  }
  const result = validateContent(value);
  const errors = [...result.errors];
  const warnings: ContentIssue[] = [];
  for (const w of result.warnings) {
    if (w.code === "unknown-node-type") errors.push({ ...w, message: `the editor has no node type "${w.nodeType}"` });
    else warnings.push(w);
  }
  if (result.ok && (value as LexicalContent).root.children.length === 0) {
    errors.push({ code: "invalid-root", message: "needs at least one block, such as an empty paragraph", path: "root.children" });
  }
  return { content: errors.length === 0 ? (value as LexicalContent) : null, errors, warnings };
}
