import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate, useParams } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";
import { EASE, SPRING } from "../lib/motion";
import {
  Compass,
  LogOut,
  MailWarning,
  MessageSquarePlus,
  MessagesSquare,
  ShieldCheck,
  SlidersHorizontal,
  UserRound,
} from "lucide-react";
import { api } from "../lib/api";
import { Brand } from "./Brand";
import { useAuth } from "../context/AuthContext";
import { useConversations } from "../context/ConversationsContext";
import { ConversationsProvider } from "../context/ConversationsContext";
import { cn } from "../lib/cn";
import { errorMessage } from "../lib/errors";
import { formatDate, initials } from "../lib/format";

const navItems = [
  { to: "/app/chat", label: "Assistant", icon: MessageSquarePlus, end: false, adminOnly: false },
  { to: "/app/explore", label: "Explorer", icon: Compass, end: true, adminOnly: false },
  { to: "/app/history", label: "Historique", icon: MessagesSquare, end: true, adminOnly: false },
  { to: "/app/profile", label: "Profil", icon: UserRound, end: true, adminOnly: false },
  { to: "/app/admin", label: "Admin", icon: SlidersHorizontal, end: true, adminOnly: true },
];

function visibleNavItems(isAdmin: boolean) {
  return navItems.filter((item) => !item.adminOnly || isAdmin);
}

function Sidebar() {
  const { items, loading } = useConversations();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams();

  const activeId = location.pathname.startsWith("/app/chat/") ? params.id : undefined;

  async function handleLogout() {
    await logout();
    navigate("/", { replace: true });
  }

  return (
    <aside className="hidden w-[288px] shrink-0 flex-col border-r border-line bg-surface lg:flex">
      <div className="px-5 pt-6 pb-4">
        <Brand to="/app/chat" />
      </div>

      <div className="px-4">
        <NavLink
          to="/app/chat"
          className="flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary px-4 text-body font-semibold text-white transition-colors hover:bg-primary-deep"
        >
          <MessageSquarePlus aria-hidden="true" className="size-4" />
          Nouvelle question
        </NavLink>
      </div>

      <div className="mt-6 flex min-h-0 flex-1 flex-col">
        <p className="px-5 pb-2 text-caption font-semibold tracking-[0.14em] text-muted uppercase">
          Conversations récentes
        </p>
        <div className="scrollbar-none min-h-0 flex-1 overflow-y-auto px-2">
          {loading && (
            <div className="space-y-2 px-3 py-2" aria-hidden="true">
              {[0, 1, 2].map((index) => (
                <div key={index} className="h-9 animate-pulse rounded-lg bg-canvas" />
              ))}
            </div>
          )}

          {!loading && items.length === 0 && (
            <p className="px-3 py-3 text-body leading-5 text-muted">
              Vos échanges apparaîtront ici. Posez une première question pour commencer.
            </p>
          )}

          <ul className="space-y-0.5">
            {items.slice(0, 12).map((item, index) => (
              <motion.li
                key={item.id}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.24, ease: EASE, delay: Math.min(index, 6) * 0.03 }}
              >
                <NavLink
                  to={`/app/chat/${item.id}`}
                  className={cn(
                    "group block rounded-lg px-3 py-2.5 transition-colors",
                    activeId === item.id
                      ? "bg-primary-mist text-primary-deep"
                      : "text-ink/85 hover:bg-canvas",
                  )}
                >
                  <span className="line-clamp-1 block text-body font-medium">{item.title}</span>
                  <span className="mt-0.5 block text-caption text-muted">
                    {formatDate(item.updated_at)}
                  </span>
                </NavLink>
              </motion.li>
            ))}
          </ul>
        </div>
      </div>

      <nav aria-label="Navigation principale" className="border-t border-line px-2 py-3">
        <ul className="space-y-0.5">
          {visibleNavItems(user?.role === "admin").map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "relative flex min-h-10 items-center gap-3 rounded-lg px-3 text-body font-medium transition-colors",
                    isActive ? "text-primary-deep" : "text-muted hover:bg-canvas hover:text-ink",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="sidebar-active"
                        className="absolute inset-0 rounded-lg bg-primary-mist"
                        transition={SPRING}
                      />
                    )}
                    <item.icon aria-hidden="true" className="relative size-4" />
                    <span className="relative">{item.label}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
          <li>
            <NavLink
              to="/app/privacy"
              className={({ isActive }) =>
                cn(
                  "relative flex min-h-10 items-center gap-3 rounded-lg px-3 text-body font-medium transition-colors",
                  isActive ? "text-primary-deep" : "text-muted hover:bg-canvas hover:text-ink",
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="sidebar-active"
                      className="absolute inset-0 rounded-lg bg-primary-mist"
                      transition={SPRING}
                    />
                  )}
                  <ShieldCheck aria-hidden="true" className="relative size-4" />
                  <span className="relative">Confidentialité</span>
                </>
              )}
            </NavLink>
          </li>
        </ul>
      </nav>

      <div className="border-t border-line p-3">
        <div className="flex items-center gap-3 rounded-md bg-canvas px-3 py-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft text-small font-bold text-primary-deep">
            {initials(user?.username ?? "?")}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-body font-semibold text-ink">{user?.username}</p>
            {user?.role === "admin" && <p className="text-caption text-muted">Administrateur</p>}
          </div>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Se déconnecter"
            title="Se déconnecter"
            className="grid size-9 place-items-center rounded-lg text-muted transition-colors hover:bg-surface hover:text-danger"
          >
            <LogOut aria-hidden="true" className="size-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}

function DemoBanner() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user?.demo) return null;

  const quick = user.demo_mode === "quick";
  const badge = quick ? "COMPTE DÉMO" : "MODE DÉMO LIBRE";
  const message = quick
    ? "Vous utilisez un compte de démonstration. Les données affichées sont fictives."
    : "Vous explorez cette application sans compte. Vos modifications sont temporaires.";
  const bannerClass = quick
    ? "border-warn/30 bg-warn-soft text-warn"
    : "border-primary-soft bg-primary-mist text-primary-deep";
  const badgeClass = quick ? "bg-warn text-white" : "bg-primary text-white";

  async function leave() {
    // Quitter l'espace protégé d'abord : sinon la garde de route renvoie vers /login.
    navigate("/", { replace: true });
    await logout();
  }

  return (
    <div
      className={`flex flex-col gap-2 border-b px-4 py-2.5 text-small sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3 sm:gap-y-1 sm:py-2 ${bannerClass}`}
    >
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
        <span
          className={`rounded-full px-2 py-0.5 text-caption font-bold tracking-wide ${badgeClass}`}
        >
          {badge}
        </span>
        <p className="min-w-0 flex-1 leading-5">{message}</p>
      </div>
      <button
        type="button"
        onClick={() => void leave()}
        className="self-start font-semibold underline underline-offset-4 hover:no-underline sm:self-auto"
      >
        Quitter la démonstration
      </button>
    </div>
  );
}

function UnverifiedBanner() {
  const { user } = useAuth();
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  if (!user || user.email_verified_at) return null;

  async function resend() {
    if (!user) return;
    setState("sending");
    setError(null);
    try {
      const result = await api.resendVerification(user.email);
      if (!result.email_sent) {
        // L'API dit qu'aucun message n'est parti : ne pas afficher
        // « Lien envoyé », sinon l'utilisateur attend un email qui n'existe pas.
        setState("error");
        setError(
          "L'email n'a pas pu être envoyé : l'envoi est mal configuré sur le serveur (clé d'API ou expéditeur refusé). Prévenez l'administrateur du service.",
        );
        return;
      }
      setState("sent");
    } catch (caught) {
      // Sans transport configuré, l'API répond 503 : on l'annonce au lieu de
      // laisser croire qu'un lien est parti.
      setState("error");
      setError(errorMessage(caught));
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line bg-warn-soft px-4 py-2 text-small text-warn">
      <MailWarning aria-hidden="true" className="size-4 shrink-0" />
      <p className="min-w-0 flex-1">
        Adresse email non confirmée pour <span className="font-semibold">{user.email}</span>. Elle
        protège la récupération du compte et les notifications.
      </p>
      <button
        type="button"
        onClick={() => void resend()}
        disabled={state === "sending" || state === "sent"}
        className="font-semibold underline underline-offset-4 hover:no-underline disabled:opacity-70"
      >
        {state === "sent"
          ? "Lien envoyé"
          : state === "sending"
            ? "Envoi…"
            : state === "error"
              ? "Réessayer"
              : "Renvoyer le lien"}
      </button>
      {state === "error" && error && (
        <p role="alert" className="basis-full leading-5">
          {error}
        </p>
      )}
    </div>
  );
}

function MobileHeader() {
  const { user } = useAuth();
  return (
    <header className="flex items-center justify-between border-b border-line bg-surface px-4 py-3 lg:hidden">
      <Brand to="/app/chat" />
      <NavLink
        to="/app/profile"
        aria-label="Mon profil"
        className="grid size-10 place-items-center rounded-full bg-primary-soft text-small font-bold text-primary-deep"
      >
        {initials(user?.username ?? "?")}
      </NavLink>
    </header>
  );
}

function MobileNav() {
  const { user } = useAuth();
  const items = visibleNavItems(user?.role === "admin");

  return (
    <nav
      aria-label="Navigation principale"
      className="border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className={items.length > 4 ? "grid grid-cols-5" : "grid grid-cols-4"}>
        {items.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "flex min-h-16 flex-col items-center justify-center gap-1 text-caption font-medium transition-colors",
                  isActive ? "text-primary-deep" : "text-muted hover:text-ink",
                )
              }
            >
              <item.icon aria-hidden="true" className="size-5" />
              {item.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * Changement d'écran : un souffle de 6 px, jamais plus.
 * Les conversations d'un même fil (`/app/chat/:id`) partagent la même clé :
 * ouvrir un fil voisin ne remonte pas l'écran ni ne recharge l'historique.
 */
function PageFrame({ children }: { children: ReactNode }) {
  const location = useLocation();
  const reduceMotion = useReducedMotion();
  const group = location.pathname.startsWith("/app/chat") ? "/app/chat" : location.pathname;

  return (
    <motion.div
      key={group}
      className="h-full"
      initial={reduceMotion ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

function ShellBody() {
  return (
    <div className="flex h-dvh overflow-hidden bg-canvas">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-white"
      >
        Aller au contenu
      </a>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileHeader />
        <DemoBanner />
        <UnverifiedBanner />
        <main id="main-content" className="min-h-0 flex-1 overflow-hidden">
          <PageFrame>
            <Outlet />
          </PageFrame>
        </main>
        <MobileNav />
      </div>
    </div>
  );
}

export function AppShell() {
  return (
    <ConversationsProvider>
      <ShellBody />
    </ConversationsProvider>
  );
}
