"use client";

/** Only ever loaded through `next/dynamic` (see json-dialog.tsx) so CodeMirror stays out of the main bundle. */
import { json, jsonParseLinter } from "@codemirror/lang-json";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { linter, lintGutter } from "@codemirror/lint";
import { tags } from "@lezer/highlight";
import { basicSetup, EditorView } from "codemirror";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { LuTriangleAlert } from "react-icons/lu";
import type { LexicalContent } from "@blog/shared";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { copyText } from "@/lib/clipboard";
import { errorMessage } from "@/lib/errors";
import { checkContentJson, formatContentJson, type ContentCheck } from "./json-content";

const MAX_LISTED_ISSUES = 50;

/** Colours come from the admin's theme tokens, so light/dark needs no second theme. */
const theme = EditorView.theme({
  "&": { height: "55dvh", backgroundColor: "var(--c-panel)", color: "var(--c-ink)", fontSize: "0.8125rem" },
  ".cm-content": { caretColor: "var(--c-ink)" },
  ".cm-cursor": { borderLeftColor: "var(--c-ink)" },
  ".cm-gutters": { backgroundColor: "var(--c-panel-2)", color: "var(--c-muted)", borderRightColor: "var(--c-edge)" },
  ".cm-activeLine, .cm-activeLineGutter": { backgroundColor: "color-mix(in srgb, var(--c-brand) 8%, transparent)" },
  "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground": {
    backgroundColor: "color-mix(in srgb, var(--c-brand) 30%, transparent)",
  },
  ".cm-panels, .cm-tooltip": { backgroundColor: "var(--c-panel-2)", color: "var(--c-ink)", borderColor: "var(--c-edge)" },
  ".cm-textfield, .cm-button": { backgroundColor: "var(--c-panel)", backgroundImage: "none", color: "var(--c-ink)", borderColor: "var(--c-edge-strong)" },
  ".cm-foldPlaceholder": { backgroundColor: "var(--c-panel-2)", color: "var(--c-muted)", borderColor: "var(--c-edge)" },
});
const highlight = HighlightStyle.define([
  { tag: tags.propertyName, color: "var(--c-brand)" },
  { tag: tags.string, color: "var(--c-ok)" },
  { tag: tags.number, color: "var(--c-warn)" },
  { tag: [tags.bool, tags.null], color: "var(--c-info)" },
]);

function replaceAll(view: EditorView, text: string) {
  view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text }, selection: { anchor: 0 }, scrollIntoView: true });
}

export interface JsonEditorProps {
  value: string;
  busy: boolean;
  onEdited: (edited: boolean) => void;
  onApply: (content: LexicalContent) => Promise<void>;
  onCancel: () => void;
}

export default function JsonEditorImpl({ value, busy, onEdited, onApply, onCancel }: JsonEditorProps) {
  const toast = useToast();
  const [original] = useState(() => formatContentJson(value) ?? value);
  const [check, setCheck] = useState<ContentCheck | null>(null);
  const [applyError, setApplyError] = useState<string | null>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const syntax = jsonParseLinter();
    const view = new EditorView({
      parent: hostRef.current!,
      doc: original,
      extensions: [
        basicSetup,
        json(),
        theme,
        syntaxHighlighting(highlight),
        lintGutter(),
        // Debounced by CodeMirror: marks syntax errors in the text and refreshes the issue list below it.
        linter((v) => {
          setCheck(checkContentJson(v.state.doc.toString()));
          return syntax(v);
        }),
        EditorView.contentAttributes.of({ "aria-label": "Lexical JSON" }),
        EditorView.updateListener.of((u) => {
          if (!u.docChanged) return;
          onEdited(!u.state.doc.eq(initialDoc));
          setApplyError(null);
        }),
        EditorView.domEventHandlers({
          // Pasting over everything formats the result; any other paste is left alone.
          paste(e, v) {
            const { from, to } = v.state.selection.main;
            if (from !== 0 || to !== v.state.doc.length) return false;
            const formatted = formatContentJson(e.clipboardData?.getData("text/plain") ?? "");
            if (formatted === null) return false;
            e.preventDefault();
            replaceAll(v, formatted);
            return true;
          },
        }),
      ],
    });
    const initialDoc = view.state.doc;
    viewRef.current = view;
    view.focus();
    return () => view.destroy();
  }, [original, onEdited]);

  async function loadFile(e: ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      if (viewRef.current) replaceAll(viewRef.current, formatContentJson(text) ?? text);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      input.value = ""; // lets the same file be picked again
    }
  }

  function format() {
    const view = viewRef.current;
    if (!view) return;
    const formatted = formatContentJson(view.state.doc.toString());
    if (formatted === null) toast.error("Fix the JSON syntax before formatting.");
    else replaceAll(view, formatted);
  }

  async function copyOriginal() {
    if (await copyText(original)) toast.success("Original JSON copied");
    else toast.error("Could not copy the JSON.");
  }

  async function apply() {
    const view = viewRef.current;
    if (!view) return;
    const result = checkContentJson(view.state.doc.toString());
    setCheck(result);
    setApplyError(null);
    if (!result.content) return;
    try {
      await onApply(result.content);
    } catch (err) {
      setApplyError(errorMessage(err));
    }
  }

  const issues = check ? [...check.errors.map((i) => ({ ...i, blocking: true })), ...check.warnings.map((i) => ({ ...i, blocking: false }))] : [];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => fileRef.current?.click()} disabled={busy}>
          Load file…
        </Button>
        <Button onClick={format} disabled={busy}>
          Format
        </Button>
        <Button onClick={() => void copyOriginal()}>Copy original</Button>
        <input ref={fileRef} type="file" accept=".json,.lexical,application/json" aria-label="JSON file" className="hidden" onChange={(e) => void loadFile(e)} />
      </div>

      <div ref={hostRef} inert={busy} className="overflow-hidden rounded-ctl border border-edge-strong" />

      <FormError>{applyError}</FormError>
      <div role="status" className="text-[0.8125rem]">
        {check && issues.length === 0 ? <p className="text-muted">No problems found.</p> : null}
        {issues.length > 0 ? (
          <>
            <p className={check?.errors.length ? "font-medium text-danger" : "font-medium text-warn"}>
              {check?.errors.length ? "Fix these errors before applying:" : "You can apply this, but check these warnings:"}
            </p>
            <ul className="mt-1 max-h-32 space-y-1 overflow-y-auto">
              {issues.slice(0, MAX_LISTED_ISSUES).map((issue, i) => (
                <li key={i} className={issue.blocking ? "flex gap-1.5 text-danger" : "flex gap-1.5 text-warn"}>
                  <LuTriangleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                  <span>
                    {issue.blocking ? "Error" : "Warning"} at <code className="break-all">{issue.path}</code>: {issue.message}
                  </span>
                </li>
              ))}
            </ul>
            {issues.length > MAX_LISTED_ISSUES ? <p className="mt-1 text-muted">…and {issues.length - MAX_LISTED_ISSUES} more.</p> : null}
          </>
        ) : null}
      </div>

      <div className="flex justify-end gap-2">
        <Button onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button variant="primary" onClick={() => void apply()} loading={busy}>
          Apply
        </Button>
      </div>
    </div>
  );
}
