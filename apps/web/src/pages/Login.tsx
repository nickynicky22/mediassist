import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { AtSign, CheckCircle2, Eye, EyeOff, LockKeyhole, Sparkles } from "lucide-react";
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
  const { login, startDemo, verifyMfa } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const resetDone = searchParams.get("reset") === "1";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [loading, setLoading] = useState(false);
  const [mfaRequired, setMfaRequired] = useState(false);
  const [mfaCode, setMfaCode] = useState("");
  const [demoLoading, setDemoLoading] = useState(false);

  const from = (location.state as { from?: string } | null)?.from;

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
      navigate(from && from.startsWith("/app") ? from : "/app/chat", { replace: true });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }

  async function onDemo() {
    setError(null);
    setDemoLoading(true);
    try {
      await startDemo();
      navigate(from && from.startsWith("/app") ? from : "/app/chat", { replace: true });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setDemoLoading(false);
    }
  }

  async function onVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await verifyMfa(mfaCode);
      navigate(from && from.startsWith("/app") ? from : "/app/chat", { replace: true });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Heureux de vous revoir."
      subtitle="Retrouvez vos conversations."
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
      )}

      {!mfaRequired && (
        <div className="mt-5 border-t border-line pt-5">
          <Button
            type="button"
            variant="secondary"
            size="lg"
            loading={demoLoading}
            onClick={() => void onDemo()}
            className="w-full"
          >
            <Sparkles aria-hidden="true" className="size-4" />
            Essayer la démo
          </Button>
          <p className="mt-2 text-center text-caption leading-5 text-muted">
            Sans compte · données fictives · session de 30 minutes
          </p>
        </div>
      )}

      <p className="mt-5 text-center text-caption leading-5 text-muted">
        Après 5 échecs, le compte est verrouillé pendant 15 minutes.
      </p>
    </AuthLayout>
  );
}
