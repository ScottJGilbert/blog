"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import type { LexicalContent } from "@blog/shared";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useUnsavedGuard } from "@/lib/unsaved-guard";
import type { JsonEditorProps } from "./json-editor-impl";

/** CodeMirror and the content validator are only downloaded when the dialog is first opened. */
const JsonEditor = dynamic<JsonEditorProps>(() => import("./json-editor-impl"), {
  ssr: false,
  loading: () => (
    <div role="status" aria-busy="true">
      <span className="sr-only">Loading JSON editor…</span>
      <Skeleton className="h-[55dvh] w-full" />
    </div>
  ),
});

/** Edit, paste or load the raw Lexical state of a document. Knows nothing about posts. */
export function JsonDialog({
  open,
  onClose,
  value,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  /** Serialised Lexical state shown when the dialog opens. */
  value: string;
  /** Reject to keep the dialog (and the JSON in it) open with the error's message. */
  onApply: (content: LexicalContent) => Promise<void>;
}) {
  const confirm = useConfirm();
  const [edited, setEdited] = useState(false);
  const [busy, setBusy] = useState(false);
  useUnsavedGuard(open && edited, { what: "the JSON editor" });

  function close() {
    setEdited(false);
    onClose();
  }

  async function requestClose() {
    if (busy) return;
    if (
      edited &&
      !(await confirm({
        title: "Discard JSON changes?",
        description: "Your changes to the JSON have not been applied.",
        confirmLabel: "Discard",
        cancelLabel: "Keep editing",
        tone: "danger",
      }))
    ) {
      return;
    }
    close();
  }

  async function apply(content: LexicalContent) {
    setBusy(true);
    try {
      await onApply(content);
      close();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={() => void requestClose()}
      title="Edit JSON"
      description="The raw Lexical state. Edit it, paste over it, or load a file. Applying replaces the whole body."
      size="xl"
      dismissOnBackdrop={false}
      guardClose
    >
      {open ? <JsonEditor value={value} busy={busy} onEdited={setEdited} onApply={apply} onCancel={() => void requestClose()} /> : null}
    </Dialog>
  );
}
