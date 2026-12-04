import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { MessageSquare, Search, Trash2 } from "lucide-react";
import { HistoryClock } from "../components/icons";
import { Stagger, StaggerItem } from "../components/motion/Reveal";
import { Button } from "../components/ui/Button";
import { Dialog } from "../components/ui/Dialog";
import { useToast } from "../components/ui/Toast";
import { useConversations } from "../context/ConversationsContext";
import { api } from "../lib/api";
import { errorMessage } from "../lib/errors";
import { formatDate } from "../lib/format";
import type { ConversationSummary } from "../lib/types";

export function History() {
  const { items, loading, error, refresh } = useConversations();
  const { notify } = useToast();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<ConversationSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return items;
    return items.filter((item) => item.title.toLowerCase().includes(needle));
  }, [items, query]);

  async function confirmDelete() {
    if (!selected) return;
    setDeleting(true);
    try {
      await api.deleteConversation(selected.id);
      setSelected(null);
      await refresh();
      notify("Conversation supprimée.", "success");
    } catch (caught) {
      notify(errorMessage(caught), "error");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-4xl px-5 py-7 sm:px-8 sm:py-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="flex items-center gap-2 text-heading text-primary-deep">
              <HistoryClock className="size-5 text-muted" />
              Historique
            </h1>
            <p className="mt-2 max-w-lg text-body leading-6 text-muted">
              Retrouvez vos conversations. Elles restent accessibles uniquement depuis votre compte
              et peuvent être supprimées définitivement.
            </p>
          </div>
          <Link
            to="/app/chat"
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-md bg-primary px-4 text-body font-semibold text-white hover:bg-primary-deep"
          >
            Poser une question
          </Link>
        </div>

        <div className="relative mt-6">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted"
          />
          <label htmlFor="history-search" className="sr-only">
            Rechercher dans l'historique
          </label>
          <input
            id="history-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Rechercher par titre…"
            className="h-11 w-full rounded-md border border-line bg-surface pr-4 pl-10 text-body text-ink placeholder:text-muted/60 focus:border-brand focus:ring-4 focus:ring-brand/10 focus:outline-none"
          />
        </div>

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-md bg-danger-soft px-4 py-3 text-body text-danger"
          >
            {error}
          </p>
        )}

        <div className="mt-6">
          {loading ? (
            <div className="space-y-2.5" aria-busy="true">
              {[0, 1, 2].map((index) => (
                <div key={index} className="h-20 animate-pulse rounded-card bg-line/40" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="surface px-6 py-12 text-center">
              <img
                src="/illustrations/empty-history.jpg"
                alt=""
                width={1024}
                height={1024}
                className="mx-auto size-28 object-contain"
              />
              <h2 className="mt-2 text-title text-ink">
                {query ? "Aucune conversation ne correspond" : "Aucune conversation pour l'instant"}
              </h2>
              <p className="mx-auto mt-1.5 max-w-sm text-body leading-6 text-muted">
                {query
                  ? "Essayez un autre titre, ou effacez la recherche."
                  : "Votre première question créera une conversation, puis elle apparaîtra ici."}
              </p>
              {!query && (
                <Link to="/app/chat" className="mt-4 inline-block">
                  <Button>Poser une question</Button>
                </Link>
              )}
            </div>
          ) : (
            <Stagger as="ul" className="space-y-2.5">
              {filtered.map((item) => (
                <StaggerItem as="li" key={item.id}>
                  <div className="group flex items-center gap-3 rounded-card border border-line bg-surface p-4  transition-all duration-200 hover:border-primary/25 sm:p-5">
                    <Link
                      to={`/app/chat/${item.id}`}
                      className="flex min-w-0 flex-1 items-center gap-3.5"
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-md bg-primary-mist text-primary-deep">
                        <MessageSquare aria-hidden="true" className="size-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="line-clamp-1 block text-body font-semibold text-ink group-hover:text-primary-deep">
                          {item.title}
                        </span>
                        <span className="mt-0.5 block text-caption text-muted">
                          {formatDate(item.updated_at)} · {item.message_count} message
                          {item.message_count > 1 ? "s" : ""}
                        </span>
                      </span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => setSelected(item)}
                      aria-label={`Supprimer la conversation « ${item.title} »`}
                      title="Supprimer"
                      className="grid size-10 shrink-0 place-items-center rounded-md text-muted transition-colors hover:bg-danger-soft hover:text-danger"
                    >
                      <Trash2 aria-hidden="true" className="size-4" />
                    </button>
                  </div>
                </StaggerItem>
              ))}
            </Stagger>
          )}
        </div>
      </div>

      <Dialog
        open={Boolean(selected)}
        title="Supprimer cette conversation ?"
        description="Les messages et leurs sources seront supprimés immédiatement. Cette action est définitive."
        confirmLabel="Supprimer"
        loading={deleting}
        onConfirm={() => void confirmDelete()}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <p className="rounded-md bg-canvas px-4 py-3 text-body font-medium text-ink">
            {selected.title}
          </p>
        )}
      </Dialog>
    </div>
  );
}
