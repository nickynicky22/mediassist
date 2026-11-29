import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Navigate } from "react-router-dom";
import {
  Activity,
  BadgeCheck,
  ClipboardCopy,
  Gauge,
  KeyRound,
  LockKeyhole,
  ScrollText,
  ShieldAlert,
  UserCog,
  UserPlus,
  Users,
} from "lucide-react";
import { Button } from "../components/ui/Button";
import { TextField } from "../components/ui/Field";
import { Skeleton } from "../components/ui/Skeleton";
import { useToast } from "../components/ui/Toast";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import { cn } from "../lib/cn";
import { errorMessage } from "../lib/errors";
import { formatDate } from "../lib/format";
import { emailError, focusFirstInvalid, hasErrors, type FieldErrors } from "../lib/validation";
import type { AdminAiConfig, AdminLog, AdminMetrics, AdminUsage, AdminUser } from "../lib/types";

type Tab = "overview" | "users" | "ai" | "logs";

const tabs: Array<{ id: Tab; label: string; icon: typeof Gauge }> = [
  { id: "overview", label: "Vue d'ensemble", icon: Gauge },
  { id: "users", label: "Comptes", icon: Users },
  { id: "ai", label: "Assistant", icon: KeyRound },
  { id: "logs", label: "Journal", icon: ScrollText },
];

function MetricCard({ label, value, note }: { label: string; value: number; note?: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <p className="text-[11.5px] font-semibold tracking-[0.08em] text-muted uppercase">{label}</p>
      <p className="mt-1 font-display text-[24px] font-extrabold text-primary-deep">{value}</p>
      {note && <p className="mt-0.5 text-[12px] leading-5 text-muted">{note}</p>}
    </div>
  );
}

function Section({
  title,
  description,
  children,
  icon: Icon,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  icon?: typeof Gauge;
}) {
  return (
    <section className="surface p-5">
      <div className="flex items-start gap-3">
        {Icon && (
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-mist text-primary-deep">
            <Icon aria-hidden="true" className="size-4" />
          </span>
        )}
        <div>
          <h2 className="font-display text-[16px] font-bold text-ink">{title}</h2>
          {description && <p className="mt-1 text-[12.5px] leading-5 text-muted">{description}</p>}
        </div>
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function InvitationsPanel() {
  const { notify } = useToast();
  const [email, setEmail] = useState("");
  const [days, setDays] = useState("7");
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [result, setResult] = useState<{
    code: string;
    email: string | null;
    email_sent: boolean;
  } | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const daysValue = Number(days);
    const nextErrors: FieldErrors = {
      invitation_email: email.trim() ? emailError(email) : null,
      invitation_days:
        Number.isInteger(daysValue) && daysValue >= 1 && daysValue <= 30
          ? null
          : "Entre 1 et 30 jours.",
    };
    setErrors(nextErrors);
    if (hasErrors(nextErrors)) {
      focusFirstInvalid(event.currentTarget, nextErrors);
      return;
    }

    setLoading(true);
    try {
      const invitation = await api.admin.createInvitation({
        email: email.trim() || undefined,
        expires_in_days: Number(days),
      });
      setResult({
        code: invitation.code,
        email: invitation.email,
        email_sent: invitation.email_sent,
      });
      setEmail("");
      notify("Invitation créée. Le code n'est affiché qu'une seule fois.");
    } catch (caught) {
      notify(errorMessage(caught), "error");
    } finally {
      setLoading(false);
    }
  }

  async function copy() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.code);
      notify("Code copié.");
    } catch {
      notify("Copie impossible : sélectionnez le code manuellement.", "error");
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_160px]">
        <TextField
          label="Email du futur compte (optionnel)"
          type="email"
          name="invitation_email"
          autoComplete="off"
          placeholder="personne@exemple.com"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            setErrors((current) => ({ ...current, invitation_email: null }));
          }}
          hint="Sans email, l'invitation n'est pas envoyée : transmettez le code vous-même."
          error={errors.invitation_email}
        />
        <TextField
          label="Validité (jours)"
          type="number"
          name="invitation_days"
          min={1}
          max={30}
          value={days}
          onChange={(event) => {
            setDays(event.target.value);
            setErrors((current) => ({ ...current, invitation_days: null }));
          }}
          error={errors.invitation_days}
        />
      </div>

      <Button type="submit" loading={loading}>
        <UserPlus aria-hidden="true" className="size-4" />
        Créer une invitation
      </Button>

      {result && (
        <div className="rounded-xl border border-primary-soft bg-primary-mist p-4">
          <p className="text-[12.5px] font-semibold text-primary-deep">
            Code à usage unique — il ne sera plus affiché
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <code className="rounded-lg bg-surface px-3 py-2 text-[13px] break-all text-ink">
              {result.code}
            </code>
            <Button variant="outline" size="sm" onClick={copy}>
              <ClipboardCopy aria-hidden="true" className="size-3.5" />
              Copier
            </Button>
          </div>
          <p className="mt-2 text-[12px] leading-5 text-muted">
            {result.email
              ? result.email_sent
                ? `Email envoyé à ${result.email}.`
                : `Email non envoyé (SMTP non configuré) : transmettez le code à ${result.email}.`
              : "Aucun email associé : transmettez le code par un canal sûr."}
          </p>
        </div>
      )}
    </form>
  );
}

function AiPanel() {
  const { notify } = useToast();
  const [config, setConfig] = useState<AdminAiConfig | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api.admin
      .aiConfig()
      .then((value) => {
        if (active) setConfig(value);
      })
      .catch((caught) => {
        if (active) setError(errorMessage(caught));
      });
    return () => {
      active = false;
    };
  }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!config) return;
    setSaving(true);
    try {
      const updated = await api.admin.updateAiConfig({
        ai_enabled: config.ai_enabled,
        ai_mode: config.ai_mode,
        ai_model: config.ai_model,
        ai_temperature: config.ai_temperature,
        daily_question_quota: config.daily_question_quota,
      });
      setConfig(updated);
      notify("Configuration de l'assistant enregistrée.");
    } catch (caught) {
      notify(errorMessage(caught), "error");
    } finally {
      setSaving(false);
    }
  }

  if (error) return <p className="text-[13px] text-danger">{error}</p>;
  if (!config) return <Skeleton className="h-40 w-full" />;

  return (
    <form onSubmit={save} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Modèle"
          value={config.ai_model ?? ""}
          onChange={(event) =>
            setConfig({ ...config, ai_model: event.target.value.trim() || null })
          }
          hint="Identifiant du modèle côté fournisseur, par exemple openai/gpt-oss-120b."
        />
        <div className="space-y-1.5">
          <label htmlFor="ai-mode" className="block text-[13px] font-semibold text-ink">
            Mode de génération
          </label>
          <select
            id="ai-mode"
            value={config.ai_mode}
            onChange={(event) =>
              setConfig({ ...config, ai_mode: event.target.value as AdminAiConfig["ai_mode"] })
            }
            className="h-12 w-full rounded-xl border border-line bg-surface px-3.5 text-[15px] text-ink focus:border-brand focus:ring-4 focus:ring-brand/10 focus:outline-none"
          >
            <option value="simulated">Simulé — aucun appel externe</option>
            <option value="real">Réel — appel du fournisseur</option>
          </select>
          <p className="text-[12.5px] leading-5 text-muted">
            Le mode réel exige une clé fournisseur côté service IA et un corpus relu.
          </p>
        </div>
        <TextField
          label="Température"
          type="number"
          min={0}
          max={1}
          step={0.1}
          value={config.ai_temperature}
          onChange={(event) => setConfig({ ...config, ai_temperature: Number(event.target.value) })}
        />
        <TextField
          label="Quota quotidien par compte"
          type="number"
          min={1}
          max={200}
          value={config.daily_question_quota}
          onChange={(event) =>
            setConfig({ ...config, daily_question_quota: Number(event.target.value) })
          }
        />
      </div>

      <label className="flex items-center gap-3 rounded-xl border border-line bg-canvas px-4 py-3">
        <input
          type="checkbox"
          checked={config.ai_enabled}
          onChange={(event) => setConfig({ ...config, ai_enabled: event.target.checked })}
          className="size-4 accent-primary"
        />
        <span className="text-[13px] font-medium text-ink">
          Assistant activé pour les comptes pilotes
        </span>
      </label>

      <p className="text-[12px] leading-5 text-muted">
        Version du prompt : <span className="font-semibold text-ink">{config.prompt_version}</span>.
        Les urgences restent détectées par les règles du serveur, jamais par le modèle.
      </p>

      <Button type="submit" loading={saving}>
        <BadgeCheck aria-hidden="true" className="size-4" />
        Enregistrer
      </Button>
    </form>
  );
}

export function Admin() {
  const { user } = useAuth();
  const { notify } = useToast();
  const [tab, setTab] = useState<Tab>("overview");
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [usage, setUsage] = useState<AdminUsage | null>(null);
  const [logs, setLogs] = useState<AdminLog[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    try {
      setUsers(await api.admin.users());
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }, []);

  useEffect(() => {
    if (user?.role !== "admin") return;
    let active = true;

    void (async () => {
      try {
        const [metricsValue, usersValue, usageValue, logsValue] = await Promise.all([
          api.admin.metrics(),
          api.admin.users(),
          api.admin.usage(),
          api.admin.logs(30),
        ]);
        if (!active) return;
        setMetrics(metricsValue);
        setUsers(usersValue);
        setUsage(usageValue);
        setLogs(logsValue.items);
      } catch (caught) {
        if (active) setError(errorMessage(caught));
      }
    })();

    return () => {
      active = false;
    };
  }, [user?.role]);

  if (user?.role !== "admin") {
    return <Navigate to="/app/chat" replace />;
  }

  async function toggleStatus(target: AdminUser) {
    const next = target.status === "active" ? "suspended" : "active";
    if (
      next === "suspended" &&
      !window.confirm(`Suspendre ${target.username} ? Ses sessions seront révoquées.`)
    ) {
      return;
    }

    setBusyId(target.id);
    try {
      const updated = await api.admin.setUserStatus(target.id, next);
      setUsers((current) =>
        current ? current.map((item) => (item.id === updated.id ? updated : item)) : current,
      );
      notify(next === "suspended" ? "Compte suspendu." : "Compte réactivé.");
    } catch (caught) {
      notify(errorMessage(caught), "error");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:py-10">
        <header>
          <p className="eyebrow">
            <LockKeyhole aria-hidden="true" className="size-3.5" />
            Administration
          </p>
          <h1 className="mt-3 font-display text-[26px] leading-tight font-extrabold text-primary-deep sm:text-[32px]">
            Pilotage du pilote
          </h1>
          <p className="mt-1.5 max-w-2xl text-[13.5px] leading-6 text-muted">
            Comptes, invitations, consommation et configuration de l'assistant. Aucun contenu
            médical des conversations n'est exposé ici.
          </p>
        </header>

        <div
          role="tablist"
          aria-label="Sections d'administration"
          className="mt-6 flex gap-1 overflow-x-auto rounded-xl border border-line bg-surface p-1"
        >
          {tabs.map((item) => (
            <button
              key={item.id}
              role="tab"
              type="button"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={cn(
                "inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg px-3 text-[13px] font-semibold whitespace-nowrap transition-colors",
                tab === item.id
                  ? "bg-primary-mist text-primary-deep"
                  : "text-muted hover:bg-canvas hover:text-ink",
              )}
            >
              <item.icon aria-hidden="true" className="size-4" />
              {item.label}
            </button>
          ))}
        </div>

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-xl bg-danger-soft px-4 py-3 text-[13px] text-danger"
          >
            {error}
          </p>
        )}

        <div className="mt-5 space-y-5">
          {tab === "overview" && (
            <>
              <Section
                title="Indicateurs"
                description="Vue agrégée, sans contenu des messages."
                icon={Activity}
              >
                {metrics ? (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    <MetricCard
                      label="Comptes"
                      value={metrics.users_total}
                      note={`${metrics.users_active} actifs`}
                    />
                    <MetricCard label="Suspendus" value={metrics.users_suspended} />
                    <MetricCard label="Conversations" value={metrics.conversations_total} />
                    <MetricCard label="Messages" value={metrics.messages_total} />
                    <MetricCard label="Questions du jour" value={metrics.questions_today} />
                    <MetricCard label="Urgences (7 j)" value={metrics.emergencies_7d} />
                    <MetricCard label="Réponses bloquées" value={metrics.messages_blocked} />
                    <MetricCard label="Sources approuvées" value={metrics.sources_approved} />
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {[0, 1, 2, 3].map((index) => (
                      <Skeleton key={index} className="h-24" />
                    ))}
                  </div>
                )}
              </Section>

              <Section
                title="Nouvelle invitation"
                description="L'inscription est fermée : chaque compte du pilote consomme un emplacement (3 maximum)."
                icon={UserPlus}
              >
                <InvitationsPanel />
              </Section>

              <Section
                title={`Consommation du ${usage?.date ?? "jour"}`}
                description="Nombre de questions posées par compte, sur le quota quotidien."
                icon={Users}
              >
                {usage ? (
                  usage.items.length === 0 ? (
                    <p className="text-[13px] text-muted">Aucune question enregistrée ce jour.</p>
                  ) : (
                    <ul className="divide-y divide-line">
                      {usage.items.map((item) => (
                        <li
                          key={item.user_id}
                          className="flex items-center justify-between gap-3 py-2.5 text-[13px]"
                        >
                          <span className="min-w-0">
                            <span className="block truncate font-semibold text-ink">
                              {item.username}
                            </span>
                            <span className="block truncate text-[12px] text-muted">
                              {item.email}
                            </span>
                          </span>
                          <span className="shrink-0 rounded-full bg-primary-mist px-3 py-1 text-[12px] font-bold text-primary-deep">
                            {item.request_count}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )
                ) : (
                  <Skeleton className="h-20 w-full" />
                )}
              </Section>
            </>
          )}

          {tab === "users" && (
            <Section
              title="Comptes du pilote"
              description="Suspendre un compte révoque immédiatement ses sessions. Le contenu médical reste inaccessible à l'administration."
              icon={UserCog}
            >
              {users ? (
                <ul className="divide-y divide-line">
                  {users.map((item) => (
                    <li key={item.id} className="flex flex-wrap items-center gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-2 text-[13.5px] font-semibold text-ink">
                          {item.username}
                          {item.role === "admin" && (
                            <span className="rounded-full bg-info-soft px-2 py-0.5 text-[10.5px] font-bold tracking-wide text-info uppercase">
                              Admin
                            </span>
                          )}
                        </p>
                        <p className="truncate text-[12px] text-muted">{item.email}</p>
                        <p className="mt-0.5 text-[11.5px] text-muted">
                          Emplacement {item.slot ?? "—"} · Dernière connexion :{" "}
                          {formatDate(item.last_login_at)}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-1 text-[11px] font-bold uppercase",
                          item.status === "active"
                            ? "bg-primary-mist text-primary-deep"
                            : "bg-danger-soft text-danger",
                        )}
                      >
                        {item.status === "active" ? "Actif" : "Suspendu"}
                      </span>
                      <Button
                        variant={item.status === "active" ? "outline" : "secondary"}
                        size="sm"
                        loading={busyId === item.id}
                        disabled={item.id === user.id}
                        onClick={() => toggleStatus(item)}
                      >
                        {item.status === "active" ? (
                          <>
                            <ShieldAlert aria-hidden="true" className="size-3.5" />
                            Suspendre
                          </>
                        ) : (
                          <>
                            <BadgeCheck aria-hidden="true" className="size-3.5" />
                            Réactiver
                          </>
                        )}
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : (
                <Skeleton className="h-32 w-full" />
              )}
              <Button variant="ghost" size="sm" className="mt-2" onClick={() => void loadUsers()}>
                Actualiser
              </Button>
            </Section>
          )}

          {tab === "ai" && (
            <Section
              title="Assistant et quotas"
              description="Le mode simulé ne contacte aucun fournisseur. Le mode réel exige une clé et un corpus approuvé."
              icon={KeyRound}
            >
              <AiPanel />
            </Section>
          )}

          {tab === "logs" && (
            <Section
              title="Journal d'audit"
              description="Les 30 dernières actions tracées."
              icon={ScrollText}
            >
              {logs ? (
                logs.length === 0 ? (
                  <p className="text-[13px] text-muted">Aucune action enregistrée.</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {logs.map((item) => (
                      <li key={item.id} className="py-2.5">
                        <p className="flex flex-wrap items-center gap-2 text-[13px]">
                          <span className="font-mono text-[12px] font-semibold text-primary-deep">
                            {item.action}
                          </span>
                          <span className="text-[12px] text-muted">
                            {item.actor_username ?? "système"} · {formatDate(item.created_at)}
                          </span>
                        </p>
                        {item.metadata && (
                          <p className="mt-0.5 truncate font-mono text-[11.5px] text-muted">
                            {JSON.stringify(item.metadata)}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )
              ) : (
                <Skeleton className="h-24 w-full" />
              )}
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}
