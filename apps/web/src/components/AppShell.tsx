import { NavLink, Outlet, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  Compass,
  LogOut,
  MessageSquarePlus,
  MessagesSquare,
  ShieldCheck,
  SlidersHorizontal,
  UserRound,
} from "lucide-react";
import { Brand } from "./Brand";
import { useAuth } from "../context/AuthContext";
import { useConversations } from "../context/ConversationsContext";
import { ConversationsProvider } from "../context/ConversationsContext";
import { cn } from "../lib/cn";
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
    <aside className="hidden w-[288px] shrink-0 flex-col border-r border-line bg-surface/80 backdrop-blur-xl lg:flex">
      <div className="px-5 pt-6 pb-4">
        <Brand to="/app/chat" />
      </div>

      <div className="px-4">
        <NavLink
          to="/app/chat"
          className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-[14px] font-semibold text-white shadow-[0_10px_24px_-14px_rgba(15,95,88,0.9)] transition-colors hover:bg-primary-deep"
        >
          <MessageSquarePlus aria-hidden="true" className="size-4" />
          Nouvelle question
        </NavLink>
      </div>

      <div className="mt-6 flex min-h-0 flex-1 flex-col">
        <p className="px-5 pb-2 text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">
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
            <p className="px-3 py-3 text-[13px] leading-5 text-muted">
              Vos échanges apparaîtront ici. Posez une première question pour commencer.
            </p>
          )}

          <ul className="space-y-0.5">
            {items.slice(0, 12).map((item) => (
              <li key={item.id}>
                <NavLink
                  to={`/app/chat/${item.id}`}
                  className={cn(
                    "group block rounded-lg px-3 py-2.5 transition-colors",
                    activeId === item.id
                      ? "bg-primary-mist text-primary-deep"
                      : "text-ink/85 hover:bg-canvas",
                  )}
                >
                  <span className="line-clamp-1 block text-[13.5px] font-medium">{item.title}</span>
                  <span className="mt-0.5 block text-[11.5px] text-muted">
                    {formatDate(item.updated_at)}
                  </span>
                </NavLink>
              </li>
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
                    "flex min-h-10 items-center gap-3 rounded-lg px-3 text-[13.5px] font-medium transition-colors",
                    isActive
                      ? "bg-primary-mist text-primary-deep"
                      : "text-muted hover:bg-canvas hover:text-ink",
                  )
                }
              >
                <item.icon aria-hidden="true" className="size-4" />
                {item.label}
              </NavLink>
            </li>
          ))}
          <li>
            <NavLink
              to="/app/privacy"
              className={({ isActive }) =>
                cn(
                  "flex min-h-10 items-center gap-3 rounded-lg px-3 text-[13.5px] font-medium transition-colors",
                  isActive
                    ? "bg-primary-mist text-primary-deep"
                    : "text-muted hover:bg-canvas hover:text-ink",
                )
              }
            >
              <ShieldCheck aria-hidden="true" className="size-4" />
              Confidentialité
            </NavLink>
          </li>
        </ul>
      </nav>

      <div className="border-t border-line p-3">
        <div className="flex items-center gap-3 rounded-xl bg-canvas px-3 py-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft text-[12px] font-bold text-primary-deep">
            {initials(user?.username ?? "?")}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-ink">{user?.username}</p>
            <p className="truncate text-[11px] text-muted">
              {user?.role === "admin" ? "Administrateur" : "Compte pilote"}
            </p>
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

function MobileHeader() {
  const { user } = useAuth();
  return (
    <header className="flex items-center justify-between border-b border-line bg-surface/90 px-4 py-3 backdrop-blur-xl lg:hidden">
      <Brand to="/app/chat" />
      <NavLink
        to="/app/profile"
        aria-label="Mon profil"
        className="grid size-10 place-items-center rounded-full bg-primary-soft text-[12px] font-bold text-primary-deep"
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
      className="border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
    >
      <ul className={items.length > 4 ? "grid grid-cols-5" : "grid grid-cols-4"}>
        {items.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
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
        <main id="main-content" className="min-h-0 flex-1 overflow-hidden">
          <Outlet />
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
