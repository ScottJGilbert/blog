"use client";

import { useState } from "react";
import { FaDiscord, FaGithub, FaGoogle, FaLinkedin } from "react-icons/fa";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form";
import { authClient } from "@/lib/auth-client";
import { withBase } from "@/lib/base-path";
import { loginUrl } from "@/lib/safe-next";

const isOn = (v: string | undefined) => v === "1" || v === "true";

/** Same flags as the public site (apps/web/src/lib/auth-client.ts). Next only inlines literal `process.env.NAME` reads. */
const PROVIDERS = [
  { id: "google", label: "Google", Icon: FaGoogle, on: isOn(process.env.NEXT_PUBLIC_AUTH_GOOGLE) },
  { id: "github", label: "GitHub", Icon: FaGithub, on: isOn(process.env.NEXT_PUBLIC_AUTH_GITHUB) },
  { id: "linkedin", label: "LinkedIn", Icon: FaLinkedin, on: isOn(process.env.NEXT_PUBLIC_AUTH_LINKEDIN) },
  { id: "discord", label: "Discord", Icon: FaDiscord, on: isOn(process.env.NEXT_PUBLIC_AUTH_DISCORD) },
].filter((p) => p.on);

export function SocialButtons({ next }: { next: string }) {
  const [error, setError] = useState<string | null>(null);
  if (PROVIDERS.length === 0) return null;

  async function go(provider: string) {
    setError(null);
    // The login page sends admins on to `next`, shows everyone else "Not authorised", and renders `?error=`.
    const url = withBase(loginUrl(next));
    const { error } = await authClient.signIn.social({ provider, callbackURL: url, errorCallbackURL: url });
    if (error) setError("Social sign-in is unavailable. Please try again or use your password.");
  }

  return (
    <div className="mt-5 space-y-3">
      <p className="flex items-center gap-3 text-sm text-muted">
        <span aria-hidden className="h-px flex-1 bg-edge" />
        or continue with
        <span aria-hidden className="h-px flex-1 bg-edge" />
      </p>
      <div className="grid gap-2">
        {PROVIDERS.map(({ id, label, Icon }) => (
          <Button key={id} icon={<Icon aria-hidden className="size-4" />} onClick={() => go(id)}>
            {label}
          </Button>
        ))}
      </div>
      <FormError>{error}</FormError>
    </div>
  );
}
