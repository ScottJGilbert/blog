"use client";

import useSWR from "swr";
import { LuExternalLink } from "react-icons/lu";
import { Card, PageHeader } from "@/components/page-header";
import { EmptyState, ErrorState } from "@/components/ui/empty-state";
import { CardSkeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";

/** Listmonk owns the list; this page only shows its size and the way there. */
export function SubscribersView() {
  const { data, error, mutate } = useSWR(["audience"], () => api.admin.audience());
  return (
    <>
      <PageHeader title="Subscribers" description="People subscribed to the newsletter. The list is kept in Listmonk." />
      {error && !data ? (
        <Card>
          <ErrorState message={errorMessage(error)} onRetry={() => mutate()} />
        </Card>
      ) : !data ? (
        <CardSkeleton className="h-40" label="Loading subscribers" />
      ) : !data.configured ? (
        <Card>
          <EmptyState title="No newsletter provider" description="Set LISTMONK_URL and its credentials to let readers subscribe." />
        </Card>
      ) : (
        <Card className="p-5">
          <p className="text-3xl font-semibold tabular-nums">{data.subscribers?.toLocaleString("en") ?? "—"}</p>
          <p className="mt-1 text-sm text-muted">
            {data.subscribers === null ? "Listmonk didn’t answer, so the number of subscribers isn’t known right now." : data.subscribers === 1 ? "subscriber" : "subscribers"}
          </p>
          {data.manageUrl ? (
            <p className="mt-4">
              <a href={data.manageUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-brand hover:underline">
                Open the list in Listmonk
                <LuExternalLink aria-hidden className="size-4" />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </p>
          ) : null}
          <p className="mt-2 text-[0.8125rem] text-muted">Search, export, remove or block subscribers there. Readers subscribe and unsubscribe themselves.</p>
        </Card>
      )}
    </>
  );
}
