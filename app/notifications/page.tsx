import Link from "next/link";
import { notificationAction } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { NotificationRefresh } from "@/components/notification-refresh";
import { listNotifications } from "@/lib/notifications";
import { requireUser } from "@/lib/session";

export default async function Page({ searchParams }: { searchParams: Promise<{ view?: string; page?: string }> }) {
  const actor = await requireUser("/notifications");
  const { view, page } = await searchParams;
  const unreadOnly = view === "unread";
  const result = await listNotifications(actor, { unreadOnly, page: Number(page || 1) });
  const pageUrl = (number: number) => `/notifications?view=${unreadOnly ? "unread" : "all"}&page=${number}`;
  return <>
    <div className="page-title-row"><div><p className="eyebrow">Workspace updates</p><h1>Notifications</h1><p className="page-subtitle">Keep up with invitations, applications and reviews. Refresh to check for the latest updates.</p></div><NotificationRefresh /></div>
    <div className="notification-toolbar">
      <nav className="review-filters" aria-label="Notification status"><Link href="/notifications?view=all" aria-current={!unreadOnly ? "page" : undefined}>All<span>{result.total}</span></Link><Link href="/notifications?view=unread" aria-current={unreadOnly ? "page" : undefined}>Unread<span>{result.unread}</span></Link></nav>
      {result.unread > 0 && <ActionForm action={notificationAction} label="Mark all as read" className="notification-read-action"><input type="hidden" name="intent" value="all" /></ActionForm>}
    </div>
    {result.items.length ? <div className="section-stack">{result.items.map((item) => <article key={item.id} className={`form-card notification-card${item.readAt ? "" : " notification-unread"}`}>
      <div className="notification-meta"><span className={`status ${item.readAt ? "complete" : "review"}`}>{item.readAt ? "Read" : "Unread"}</span><time dateTime={item.createdAt.toISOString()}>{item.createdAt.toLocaleString("en-JM", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Jamaica" })}</time></div>
      <h2>{item.title}</h2><p>{item.description}</p>
      <div className="notification-controls">{item.href && <Link href={item.href} className="button ghost">Open application</Link>}<ActionForm action={notificationAction} label={item.readAt ? "Mark unread" : "Mark as read"} className="notification-read-action"><input type="hidden" name="id" value={item.id} /><input type="hidden" name="intent" value={item.readAt ? "unread" : "read"} /></ActionForm></div>
    </article>)}</div> : <div className="empty-state"><h2>{unreadOnly ? "You’re all caught up" : "No notifications yet"}</h2><p>{unreadOnly ? "You have no unread updates. Check All to see your previous notifications." : "Relevant invitations and application updates will appear here."}</p></div>}
    {result.pageCount > 1 && <nav className="notification-pagination" aria-label="Notification pages">{result.page > 1 && <Link href={pageUrl(result.page - 1)} className="button ghost">Previous</Link>}<span>Page {result.page} of {result.pageCount}</span>{result.page < result.pageCount && <Link href={pageUrl(result.page + 1)} className="button ghost">Next</Link>}</nav>}
  </>;
}
