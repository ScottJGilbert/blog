import type { PostPreview } from "@blog/shared";
import { formatDateTime } from "@/lib/format";

const STATUS_LABEL = { draft: "Draft", scheduled: "Scheduled", archived: "Archived", published: "Published" } as const;

/** Tells an admin that the page is a preview, and which status the post has. */
export function PreviewBanner({ post }: { post: PostPreview }) {
  return (
    <aside aria-label="Post preview" className="border-b border-border bg-accent-soft text-sm text-accent-soft-fg print:hidden">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 py-2 text-center">
        <p>
          <strong>
            {STATUS_LABEL[post.status]}
            {post.status === "scheduled" && ` for ${formatDateTime(post.publishedAt)}`}
          </strong>
          {" · Preview: only admins can see this page."}
        </p>
        {/* A plain link: next/link could prefetch it, which would end the preview. */}
        <a href={`/internal/preview/exit?id=${post.id}`} className="font-bold underline underline-offset-4">
          Exit preview
        </a>
      </div>
    </aside>
  );
}
