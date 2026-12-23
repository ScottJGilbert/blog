"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { FormStatus } from "@/components/ui/Field";
import { getAuthClient } from "@/lib/auth-client";
import { markSignedOut } from "@/lib/auth-store";

/** "Sign out?" confirmation shared by the header, the mobile menu and the account page. */
export function SignOutDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  function close() {
    setFailed(false);
    onClose();
  }

  async function signOut() {
    setBusy(true);
    setFailed(false);
    const { error } = await getAuthClient().signOut();
    setBusy(false);
    if (error) return setFailed(true);
    markSignedOut();
    close();
    if (pathname === "/account") router.push("/");
  }

  return (
    <Dialog open={open} onClose={close} title="Sign out?" description="You can sign back in at any time.">
      <div className="flex flex-wrap gap-3">
        <Button onClick={signOut} disabled={busy} aria-busy={busy}>
          {busy ? "Signing out…" : "Sign out"}
        </Button>
        <Button variant="secondary" onClick={close}>
          Cancel
        </Button>
      </div>
      <FormStatus kind="error" className="mt-3">
        {failed ? "Couldn't sign you out. Please try again." : null}
      </FormStatus>
    </Dialog>
  );
}
