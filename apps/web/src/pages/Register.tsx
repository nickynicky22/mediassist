import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AtSign, Eye, EyeOff, KeyRound, LockKeyhole, UserRound } from "lucide-react";
import { AuthLayout } from "../components/AuthLayout";
import { Button } from "../components/ui/Button";
import { TextField } from "../components/ui/Field";
import { useAuth } from "../context/AuthContext";
import { errorMessage } from "../lib/errors";

export function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [invitation, setInvitation] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (password.length < 12) {
      setError("Le mot de passe doit contenir au moins 12 caractères.");
      return;
    }
    if (password !== confirmation) {
      setError("Les deux mots de passe ne correspondent pas.");
      return;
    }

    setLoading(true);
    try {
      await register({
        invitation_code: invitation.trim(),
        username: username.trim(),
        email: email.trim(),
        password,
      });
      navigate("/app/chat", { replace: true });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Rejoindre le pilote."
      subtitle="L'accès est fermé et se fait sur invitation. Trois comptes sont disponibles au total."
      footer={
        <p className="text-center text-[13px] text-muted">
          Déjà un compte ?{" "}
          <Link to="/login" className="font-semibold text-primary-deep hover:underline">
            Se connecter
          </Link>
        </p>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <TextField
          label="Code d'invitation"
          name="invitation"
          autoComplete="off"
          placeholder="MEDIASSIST-…"
          value={invitation}
          onChange={(event) => setInvitation(event.target.value)}
          icon={<KeyRound aria-hidden="true" className="size-4" />}
          hint="Fourni par l'administrateur du pilote. Usage unique, valable 7 jours."
          required
        />

        <TextField
          label="Nom ou pseudonyme"
          name="username"
          autoComplete="nickname"
          placeholder="Comment souhaitez-vous être appelé ?"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          icon={<UserRound aria-hidden="true" className="size-4" />}
          minLength={2}
          maxLength={60}
          required
        />

        <TextField
          label="Adresse email"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="vous@exemple.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          icon={<AtSign aria-hidden="true" className="size-4" />}
          required
        />

        <div>
          <TextField
            label="Mot de passe"
            type={visible ? "text" : "password"}
            name="password"
            autoComplete="new-password"
            placeholder="12 caractères minimum"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            icon={<LockKeyhole aria-hidden="true" className="size-4" />}
            minLength={12}
            required
          />
          <button
            type="button"
            onClick={() => setVisible((current) => !current)}
            className="mt-1.5 inline-flex items-center gap-1.5 text-[12px] font-medium text-muted hover:text-primary-deep"
          >
            {visible ? (
              <EyeOff aria-hidden="true" className="size-3.5" />
            ) : (
              <Eye aria-hidden="true" className="size-3.5" />
            )}
            {visible ? "Masquer" : "Afficher"}
          </button>
        </div>

        <TextField
          label="Confirmer le mot de passe"
          type={visible ? "text" : "password"}
          name="password-confirmation"
          autoComplete="new-password"
          placeholder="Répétez le mot de passe"
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
          icon={<LockKeyhole aria-hidden="true" className="size-4" />}
          required
        />

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-[13px] leading-5 text-danger"
          >
            {error}
          </p>
        )}

        <Button type="submit" size="lg" loading={loading} className="w-full">
          Créer mon compte
        </Button>
      </form>

      <p className="mt-5 rounded-xl bg-canvas px-4 py-3 text-[11.5px] leading-5 text-muted">
        Après la création, vous devrez lire et accepter l'avertissement médical avant de poser votre
        première question.
      </p>
    </AuthLayout>
  );
}
