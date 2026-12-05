import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { LockKeyhole } from "lucide-react";
import { AuthLayout } from "../components/AuthLayout";
import { Button } from "../components/ui/Button";
import { TextField } from "../components/ui/Field";
import { api } from "../lib/api";
import { errorMessage } from "../lib/errors";
import {
  confirmationError,
  focusFirstInvalid,
  hasErrors,
  newPasswordError,
  type FieldErrors,
} from "../lib/validation";

export function ResetPassword() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  // Jeton dans le fragment (jamais journalisé) ; l'ancien paramètre reste lu.
  const hashToken = new URLSearchParams(location.hash.replace(/^#/, "")).get("token");
  const token = searchParams.get("token") ?? hashToken ?? "";

  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const nextErrors: FieldErrors = {
      password: newPasswordError(password),
      confirmation: confirmationError(password, confirmation),
    };
    setErrors(nextErrors);
    if (hasErrors(nextErrors)) {
      focusFirstInvalid(event.currentTarget, nextErrors);
      return;
    }

    setLoading(true);
    try {
      await api.resetPassword(token, password);
      navigate("/login?reset=1", { replace: true });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Choisir un nouveau mot de passe."
      subtitle="Le lien de réinitialisation est à usage unique et expire après 30 minutes."
      footer={
        <p className="text-center text-body text-muted">
          <Link to="/login" className="font-semibold text-primary-deep hover:underline">
            Revenir à la connexion
          </Link>
        </p>
      }
    >
      {!token ? (
        <div className="rounded-lg border border-warn/20 bg-warn-soft p-5 text-body leading-6 text-warn">
          Ce lien ne contient pas de jeton valide. Demandez une nouvelle réinitialisation.
          <Link to="/forgot-password" className="mt-3 block font-semibold underline">
            Demander un nouveau lien
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <TextField
            label="Nouveau mot de passe"
            type="password"
            name="password"
            autoComplete="new-password"
            placeholder="12 caractères minimum"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setErrors((current) => ({ ...current, password: null, confirmation: null }));
            }}
            icon={<LockKeyhole aria-hidden="true" className="size-4" />}
            minLength={12}
            error={errors.password}
            required
          />
          <TextField
            label="Confirmer le mot de passe"
            type="password"
            name="password-confirmation"
            autoComplete="new-password"
            placeholder="Répétez le mot de passe"
            value={confirmation}
            onChange={(event) => {
              setConfirmation(event.target.value);
              setErrors((current) => ({ ...current, confirmation: null }));
            }}
            icon={<LockKeyhole aria-hidden="true" className="size-4" />}
            error={errors.confirmation}
            required
          />

          {error && (
            <p
              role="alert"
              className="rounded-md border border-danger/20 bg-danger-soft px-4 py-3 text-body text-danger"
            >
              {error}
            </p>
          )}

          <Button type="submit" size="lg" loading={loading} className="w-full">
            Mettre à jour le mot de passe
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
