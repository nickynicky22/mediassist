import { useEffect, type ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { BootScreen } from "./components/BootScreen";
import { Button } from "./components/ui/Button";
import { ToastProvider } from "./components/ui/Toast";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { Admin } from "./pages/Admin";
import { Chat } from "./pages/Chat";
import { Explore } from "./pages/Explore";
import { ForgotPassword } from "./pages/ForgotPassword";
import { History } from "./pages/History";
import { Landing } from "./pages/Landing";
import { Login } from "./pages/Login";
import { MentionsLegales } from "./pages/MentionsLegales";
import { Privacy } from "./pages/Privacy";
import { Profile } from "./pages/Profile";
import { Register } from "./pages/Register";
import { ResetPassword } from "./pages/ResetPassword";
import { VerifyEmail } from "./pages/VerifyEmail";

function Protected({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <BootScreen />;
  if (!user) {
    return (
      <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />
    );
  }
  return <>{children}</>;
}

function NotFound() {
  const navigate = useNavigate();
  return (
    <div className="grid min-h-dvh place-items-center bg-canvas px-5">
      <div className="surface max-w-md p-8 text-center">
        <p className="font-display text-hero font-extrabold text-primary-soft">404</p>
        <img
          src="/photos/p5-salle-vide.webp"
          alt="Salle d'attente vide, une chaise et la lumière d'une fenêtre"
          width={1200}
          height={896}
          className="mt-4 h-32 w-full rounded-md object-cover object-center"
        />
        <h1 className="mt-4 font-display text-heading font-bold text-primary-deep">
          Cette page n'existe pas
        </h1>
        <p className="mt-2 text-body leading-6 text-muted">
          Le lien est peut-être incomplet, ou la page a été déplacée.
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <Button variant="outline" onClick={() => navigate(-1)}>
            Revenir
          </Button>
          <Button onClick={() => navigate("/")}>Accueil</Button>
        </div>
      </div>
    </div>
  );
}

function ScrollReset() {
  const location = useLocation();
  useEffect(() => {
    if (location.hash) return;
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [location.pathname, location.hash]);
  return null;
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <ScrollReset />
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/verify-email" element={<VerifyEmail />} />
            <Route path="/mentions-legales" element={<MentionsLegales />} />

            <Route
              path="/app"
              element={
                <Protected>
                  <AppShell />
                </Protected>
              }
            >
              <Route index element={<Navigate to="chat" replace />} />
              <Route path="chat" element={<Chat />} />
              <Route path="chat/:id" element={<Chat />} />
              <Route path="explore" element={<Explore />} />
              <Route path="history" element={<History />} />
              <Route path="profile" element={<Profile />} />
              <Route path="privacy" element={<Privacy />} />
              <Route path="admin" element={<Admin />} />
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}
