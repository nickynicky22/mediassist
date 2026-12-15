import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  AtSign,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
import { AuthLayout } from "../components/AuthLayout";
import { Button } from "../components/ui/Button";
import { TextField } from "../components/ui/Field";
import { useAuth } from "../context/AuthContext";
import { errorMessage } from "../lib/errors";
import {
  emailError,
  focusFirstInvalid,
  hasErrors,
  requiredError,
  type FieldErrors,
} from "../lib/validation";

export function Login() {
  const { login, startDemo, startQuickDemo, verifyMfa } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const resetDone = searchParams.get("reset") === "1";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [demoError, setDemoError] = useState<string | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [loading, setLoading] = useState(false);
  const [mfaRequired, setMfaRequired] = useState(false);
  const [mfaCode, setMfaCode] = useState("");
  const [quickLoading, setQuickLoading] = useState(false);
  const [freeLoading, setFreeLoading] = useState(false);

  const from = (location.state as { from?: string } | null)?.from;

  function nextPath(): string {
    return from && from.startsWith("/app") ? from : "/app/chat";
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const nextErrors: FieldErrors = {
      email: emailError(email),
      password: requiredError(password, "Saisissez votre mot de passe."),
    };
    setErrors(nextErrors);
    if (hasErrors(nextErrors)) {
      focusFirstInvalid(event.currentTarget, nextErrors);
      setError("Corrigez les champs signalés.");
      return;
    }

    setLoading(true);
    try {
      const needsCode = await login(email.trim(), password);
      if (needsCode) {
        setMfaRequired(true);
        return;
      }
      navigate(nextPath(), { replace: true });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }

  async function onQuickDemo() {
    setDemoError(null);
    setQuickLoading(true);
    try {
      await startQuickDemo();
      navigate(nextPath(), { replace: true });
    } catch (caught) {
      setDemoError(errorMessage(caught));
    } finally {
      setQuickLoading(false);
    }
  }

  async function onFreeDemo() {
    setDemoError(null);
    setFreeLoading(true);
    try {
      await startDemo();
      navigate(nextPath(), { replace: true });
    } catch (caught) {
      setDemoError(errorMessage(caught));
    } finally {
      setFreeLoading(false);
    }
  }

  async function onVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await verifyMfa(mfaCode);
      navigate(nextPath(), { replace: true });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Heureux de vous revoir."
      subtitle="Connectez-vous, ou découvrez l'application en un clic."
      contentWidthClass="max-w-[560px]"
      footer={
        <p className="text-center text-body text-muted">
          Pas encore de compte ?{" "}
          <Link to="/register" className="font-semibold text-primary-deep hover:underline">
            Créer un compte
          </Link>
        </p>
      }
    >
      {resetDone && (
        <div
          role="status"
          className="mb-5 flex items-start gap-2.5 rounded-md border border-primary-soft bg-primary-mist px-4 py-3 text-body text-primary-deep"
        >
          <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          Mot de passe mis à jour. Connectez-vous avec votre nouveau mot de passe.
        </div>
      )}

      {mfaRequired ? (
        <form onSubmit={onVerify} className="space-y-4" noValidate>
          <p className="rounded-md border border-line bg-canvas px-4 py-3 text-body leading-5 text-muted">
            Ce compte est protégé par la double authentification. Saisissez le code à 6 chiffres de
            votre application, ou un code de secours.
          </p>
          <TextField
            label="Code de vérification"
            name="mfa_code"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="123456"
            value={mfaCode}
            onChange={(event) => {
              setMfaCode(event.target.value);
              setError(null);
            }}
            icon={<LockKeyhole aria-hidden="true" className="size-4" />}
            required
          />
          {error && (
            <p
              role="alert"
              className="rounded-md border border-danger/20 bg-danger-soft px-4 py-3 text-body leading-5 text-danger"
            >
              {error}
            </p>
          )}
          <Button type="submit" size="lg" loading={loading} className="w-full">
            Vérifier
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            onClick={() => {
              setMfaRequired(false);
              setMfaCode("");
              setError(null);
            }}
          >
            Revenir à la connexion
          </Button>
        </form>
      ) : (
        <section aria-labelledby="discover-title" className="surface overflow-hidden">
          <div className="border-b border-line bg-primary-mist/70 px-5 py-4 sm:px-6">
            <h2 id="discover-title" className="font-display text-title font-bold text-primary-deep">
              Découvrez notre application
            </h2>
            <p className="mt-1 text-small leading-5 text-muted">
              Trois façons d'entrer : votre compte, un compte de démonstration préconfiguré, ou une
              exploration libre sans compte.
            </p>
          </div>

          <div className="space-y-3 p-4 sm:p-5">
            {demoError && (
              <p
                role="alert"
                className="rounded-md border border-danger/20 bg-danger-soft px-4 py-3 text-body leading-5 text-danger"
              >
                {demoError}
              </p>
            )}

            <div className="rounded-lg border border-primary/30 bg-primary-mist p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-2.5 py-0.5 text-caption font-bold tracking-wide text-white uppercase">
                  <Sparkles aria-hidden="true" className="size-3" />
                  Option B
                </span>
                <span className="text-caption font-semibold text-primary-deep">Accès rapide</span>
              </div>
              <h3 className="mt-2 font-display text-base font-bold text-ink">
                Accès rapide à la démo
              </h3>
              <p className="mt-1 text-small leading-5 text-muted">
                Pour découvrir l'application en quelques secondes avec un compte de démonstration
                préconfiguré. Aucun email, aucun mot de passe.
              </p>
              <Button
                type="button"
                size="lg"
                loading={quickLoading}
                onClick={() => void onQuickDemo()}
                className="mt-3 w-full"
              >
                <Sparkles aria-hidden="true" className="size-4" />
                Accès rapide à la démo
              </Button>
            </div>

            <div className="rounded-lg border border-line bg-canvas p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-0.5 text-caption font-bold tracking-wide text-muted uppercase">
                  <UserRound aria-hidden="true" className="size-3" />
                  Option C
                </span>
                <span className="text-caption font-semibold text-muted">Sans compte</span>
              </div>
              <h3 className="mt-2 font-display text-base font-bold text-ink">Mode démo libre</h3>
              <p className="mt-1 text-small leading-5 text-muted">
                Pour tester sans aucun compte. Les données sont fictives et vos modifications
                restent temporaires.
              </p>
              <Button
                type="button"
                variant="secondary"
                size="lg"
                loading={freeLoading}
                onClick={() => void onFreeDemo()}
                className="mt-3 w-full"
              >
                <UserRound aria-hidden="true" className="size-4" />
                Tester sans compte
              </Button>
            </div>

            <div className="flex items-center gap-3 pt-1 text-caption font-semibold tracking-[0.12em] text-muted uppercase">
              <span aria-hidden="true" className="h-px flex-1 bg-line" />
              <span className="inline-flex items-center gap-1.5">
                <KeyRound aria-hidden="true" className="size-3.5" />
                Option A · Connexion classique
              </span>
              <span aria-hidden="true" className="h-px flex-1 bg-line" />
            </div>

            <form onSubmit={onSubmit} className="space-y-4" noValidate>
              <TextField
                label="Adresse email"
                type="email"
                name="email"
                autoComplete="email"
                placeholder="vous@exemple.com"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setError(null);
                  if (errors.email) setErrors((current) => ({ ...current, email: null }));
                }}
                icon={<AtSign aria-hidden="true" className="size-4" />}
                error={errors.email}
                required
              />

              <div>
                <TextField
                  label="Mot de passe"
                  type={visible ? "text" : "password"}
                  name="password"
                  autoComplete="current-password"
                  placeholder="Votre mot de passe"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setError(null);
                    if (errors.password) setErrors((current) => ({ ...current, password: null }));
                  }}
                  icon={<LockKeyhole aria-hidden="true" className="size-4" />}
                  error={errors.password}
                  required
                />
                <div className="mt-1.5 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setVisible((current) => !current)}
                    className="inline-flex items-center gap-1.5 text-small font-medium text-muted hover:text-primary-deep"
                  >
                    {visible ? (
                      <EyeOff aria-hidden="true" className="size-3.5" />
                    ) : (
                      <Eye aria-hidden="true" className="size-3.5" />
                    )}
                    {visible ? "Masquer" : "Afficher"}
                  </button>
                  <Link
                    to="/forgot-password"
                    className="text-small font-medium text-primary hover:underline"
                  >
                    Mot de passe oublié ?
                  </Link>
                </div>
              </div>

              {error && (
                <p
                  role="alert"
                  className="rounded-md border border-danger/20 bg-danger-soft px-4 py-3 text-body leading-5 text-danger"
                >
                  {error}
                </p>
              )}

              <Button type="submit" size="lg" loading={loading} className="w-full">
                Se connecter
              </Button>
            </form>
          </div>
        </section>
      )}

      {!mfaRequired && (
        <p className="mt-5 flex items-start justify-center gap-1.5 text-center text-caption leading-5 text-muted">
          <ShieldCheck aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          Démonstrations isolées : données fictives, session de 30 minutes, aucune donnée réelle
          modifiée. Après 5 échecs, un compte est verrouillé 15 minutes.
        </p>
      )}
    </AuthLayout>
  );
}
