import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { AtSign, MailCheck } from "lucide-react";
import { AuthLayout } from "../components/AuthLayout";
import { Button } from "../components/ui/Button";
import { TextField } from "../components/ui/Field";
import { api } from "../lib/api";
import { errorMessage } from "../lib/errors";
import { emailError, focusFirstInvalid, hasErrors, type FieldErrors } from "../lib/validation";

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const nextErrors: FieldErrors = { email: emailError(email) };
    setErrors(nextErrors);
    if (hasErrors(nextErrors)) {
      focusFirstInvalid(event.currentTarget, nextErrors);
      return;
    }

    setLoading(true);
    try {
      await api.forgotPassword(email.trim());
      setSent(true);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Récupérer l'accès."
      subtitle="Indiquez l'adresse associée à votre compte. La réponse est identique que l'adresse existe ou non."
      footer={
        <p className="text-center text-[13px] text-muted">
          <Link to="/login" className="font-semibold text-primary-deep hover:underline">
            Revenir à la connexion
          </Link>
        </p>
      }
    >
      {sent ? (
        <div className="rounded-2xl border border-primary-soft bg-primary-mist p-5">
          <span className="grid size-10 place-items-center rounded-xl bg-surface text-primary-deep shadow-soft">
            <MailCheck aria-hidden="true" className="size-5" />
          </span>
          <h2 className="mt-4 font-display text-[18px] font-bold text-primary-deep">
            Demande enregistrée
          </h2>
          <p className="mt-2 text-[13.5px] leading-6 text-muted">
            Si un compte correspond à cette adresse, un lien de réinitialisation valable 30 minutes
            a été préparé. L'envoi dépend de la configuration email du pilote : si rien ne arrive,
            contactez son administrateur.
          </p>
        </div>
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
              if (errors.email) setErrors({});
            }}
            icon={<AtSign aria-hidden="true" className="size-4" />}
            error={errors.email}
            required
          />

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-[13px] text-danger"
            >
              {error}
            </p>
          )}

          <Button type="submit" size="lg" loading={loading} className="w-full">
            Envoyer la demande
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
