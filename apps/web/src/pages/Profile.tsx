import { useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Download,
  LogOut,
  Pencil,
  ShieldCheck,
  Trash2,
  UserRound,
} from "lucide-react";
import { Button } from "../components/ui/Button";
import { Dialog } from "../components/ui/Dialog";
import { TextField } from "../components/ui/Field";
import { useToast } from "../components/ui/Toast";
import { useAuth } from "../context/AuthContext";
import { useConversations } from "../context/ConversationsContext";
import { api, clearSession } from "../lib/api";
import { errorMessage } from "../lib/errors";
import type { MfaSetup } from "../lib/types";
import { downloadBlob, formatDate, initials } from "../lib/format";
import {
  confirmationError,
  focusFirstInvalid,
  hasErrors,
  newPasswordError,
  requiredError,
  usernameError,
  type FieldErrors,
} from "../lib/validation";

export function Profile() {
  const { user, setUser, refreshUser, logout } = useAuth();
  const { items } = useConversations();
  const navigate = useNavigate();
  const { notify } = useToast();

  const [editingName, setEditingName] = useState(false);
  const [username, setUsername] = useState(user?.username ?? "");
  const [nameError, setNameError] = useState<string | null>(null);
  const [nameLoading, setNameLoading] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordErrors, setPasswordErrors] = useState<FieldErrors>({});
  const [passwordLoading, setPasswordLoading] = useState(false);

  const [mfaSetup, setMfaSetup] = useState<MfaSetup | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [mfaError, setMfaError] = useState<string | null>(null);
  const [mfaLoading, setMfaLoading] = useState(false);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);

  const [exporting, setExporting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteErrors, setDeleteErrors] = useState<FieldErrors>({});
  const [deleting, setDeleting] = useState(false);

  const stats = useMemo(() => {
    const messages = items.reduce((total, item) => total + item.message_count, 0);
    return { conversations: items.length, messages };
  }, [items]);

  async function saveUsername(event: FormEvent) {
    event.preventDefault();
    setNameError(null);
    const trimmed = username.trim();
    const invalid = usernameError(trimmed);
    if (invalid) {
      setNameError(invalid);
      return;
    }
    if (trimmed === user?.username) {
      setEditingName(false);
      return;
    }
    setNameLoading(true);
    try {
      await api.updateProfile({ username: trimmed });
      await refreshUser();
      setEditingName(false);
      notify("Pseudonyme mis à jour.", "success");
    } catch (caught) {
      setNameError(errorMessage(caught));
    } finally {
      setNameLoading(false);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError(null);

    const nextErrors: FieldErrors = {
      current_password: requiredError(currentPassword, "Saisissez votre mot de passe actuel."),
      new_password: newPasswordError(newPassword),
      confirm_password: confirmationError(newPassword, confirmPassword),
    };
    setPasswordErrors(nextErrors);
    if (hasErrors(nextErrors)) {
      focusFirstInvalid(event.currentTarget, nextErrors);
      return;
    }

    setPasswordLoading(true);
    try {
      await api.updateProfile({
        current_password: currentPassword,
        new_password: newPassword,
      });
      notify("Mot de passe mis à jour. Reconnectez-vous.", "success");
      await logout();
      navigate("/login?reset=1", { replace: true });
    } catch (caught) {
      setPasswordError(errorMessage(caught));
    } finally {
      setPasswordLoading(false);
    }
  }

  async function beginMfaSetup() {
    setMfaError(null);
    setMfaLoading(true);
    try {
      setMfaSetup(await api.startMfaSetup());
    } catch (caught) {
      setMfaError(errorMessage(caught));
    } finally {
      setMfaLoading(false);
    }
  }

  async function confirmMfa() {
    setMfaError(null);
    setMfaLoading(true);
    try {
      const result = await api.enableMfa(mfaCode);
      setRecoveryCodes(result.recovery_codes);
      setMfaSetup(null);
      setMfaCode("");
      await refreshUser();
      notify("Double authentification activée.", "success");
    } catch (caught) {
      setMfaError(errorMessage(caught));
    } finally {
      setMfaLoading(false);
    }
  }

  async function turnOffMfa() {
    setMfaError(null);
    setMfaLoading(true);
    try {
      await api.disableMfa(mfaCode);
      setMfaCode("");
      await refreshUser();
      notify("Double authentification désactivée.", "success");
    } catch (caught) {
      setMfaError(errorMessage(caught));
    } finally {
      setMfaLoading(false);
    }
  }

  async function exportData() {
    setExporting(true);
    try {
      const blob = await api.exportProfile();
      downloadBlob(blob, "mediassist-export.json");
      notify("Export téléchargé.", "success");
    } catch (caught) {
      notify(errorMessage(caught), "error");
    } finally {
      setExporting(false);
    }
  }

  async function deleteAccount() {
    const nextErrors: FieldErrors = {
      delete_password: requiredError(deletePassword, "Saisissez votre mot de passe."),
      delete_confirmation:
        deleteConfirmation === "SUPPRIMER" ? null : "Tapez SUPPRIMER, en majuscules.",
    };
    setDeleteErrors(nextErrors);
    if (hasErrors(nextErrors)) {
      setDeleteError("Corrigez les champs signalés.");
      return;
    }
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.deleteAccount(deletePassword, deleteConfirmation);
      clearSession();
      setUser(null);
      notify("Compte supprimé. Vos conversations ont été effacées.", "success");
      navigate("/", { replace: true });
    } catch (caught) {
      setDeleteError(errorMessage(caught));
    } finally {
      setDeleting(false);
    }
  }

  if (!user) return null;

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-4xl px-5 py-7 sm:px-8 sm:py-10">
        <p className="text-caption font-semibold tracking-[0.14em] text-brand uppercase">
          Mon espace
        </p>
        <h1 className="mt-1.5 font-display text-heading leading-tight font-extrabold tracking-tight text-primary-deep">
          Profil et données
        </h1>
        <p className="mt-2 max-w-xl text-body leading-6 text-muted">
          Gérez votre compte, votre sécurité et vos droits. MediAssist ne collecte que ce qui est
          nécessaire au fonctionnement du service.
        </p>

        <div className="mt-6 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="space-y-4">
            <section className="surface p-5 sm:p-6">
              <div className="flex items-start gap-4">
                <span className="grid size-14 shrink-0 place-items-center rounded-lg bg-primary-soft text-base font-bold text-primary-deep">
                  {initials(user.username)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-title font-bold text-ink">{user.username}</h2>
                    <span className="rounded-full bg-primary-mist px-2 py-0.5 text-caption font-semibold text-primary-deep">
                      {user.role === "admin" ? "Administrateur" : "Compte patient"}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-small text-muted">{user.email}</p>
                  <p className="mt-1.5 flex items-center gap-1.5 text-caption text-muted">
                    <span className="size-1.5 rounded-full bg-brand" />
                    Compte actif · membre depuis {formatDate(user.created_at)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setUsername(user.username);
                    setEditingName((current) => !current);
                    setNameError(null);
                  }}
                  className="grid size-9 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-canvas hover:text-primary-deep"
                  aria-label="Modifier le pseudonyme"
                  title="Modifier le pseudonyme"
                >
                  <Pencil aria-hidden="true" className="size-4" />
                </button>
              </div>

              {editingName && (
                <form onSubmit={saveUsername} className="mt-5 border-t border-line pt-5">
                  <TextField
                    label="Pseudonyme"
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    icon={<UserRound aria-hidden="true" className="size-4" />}
                    minLength={2}
                    maxLength={60}
                    error={nameError}
                    required
                  />
                  <div className="mt-3 flex gap-2">
                    <Button type="submit" size="sm" loading={nameLoading}>
                      Enregistrer
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setEditingName(false)}
                    >
                      Annuler
                    </Button>
                  </div>
                </form>
              )}
            </section>

            <section className="surface p-5 sm:p-6">
              <div className="flex items-center gap-2.5">
                <span className="grid size-9 place-items-center rounded-md bg-primary-mist text-primary-deep">
                  <ShieldCheck aria-hidden="true" className="size-4" />
                </span>
                <div>
                  <h2 className="font-display text-base font-bold text-ink">Sécurité du compte</h2>
                  <p className="text-caption text-muted">
                    Changer le mot de passe révoque toutes les sessions.
                  </p>
                </div>
              </div>

              <form onSubmit={changePassword} className="mt-4 space-y-3.5">
                <TextField
                  label="Mot de passe actuel"
                  type="password"
                  name="current_password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(event) => {
                    setCurrentPassword(event.target.value);
                    setPasswordErrors((current) => ({ ...current, current_password: null }));
                  }}
                  error={passwordErrors.current_password}
                  required
                />
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <TextField
                    label="Nouveau mot de passe"
                    type="password"
                    name="new_password"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(event) => {
                      setNewPassword(event.target.value);
                      setPasswordErrors((current) => ({
                        ...current,
                        new_password: null,
                        confirm_password: null,
                      }));
                    }}
                    hint="12 caractères minimum."
                    minLength={12}
                    error={passwordErrors.new_password}
                    required
                  />
                  <TextField
                    label="Confirmer"
                    type="password"
                    name="confirm_password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(event) => {
                      setConfirmPassword(event.target.value);
                      setPasswordErrors((current) => ({ ...current, confirm_password: null }));
                    }}
                    error={passwordErrors.confirm_password}
                    required
                  />
                </div>

                {passwordError && (
                  <p role="alert" className="text-small font-medium text-danger">
                    {passwordError}
                  </p>
                )}

                <Button type="submit" loading={passwordLoading}>
                  Mettre à jour
                </Button>
              </form>
            </section>

            <section className="surface p-5 sm:p-6">
              <div className="flex items-center gap-2.5">
                <span className="grid size-9 place-items-center rounded-md bg-primary-mist text-primary-deep">
                  <ShieldCheck aria-hidden="true" className="size-4" />
                </span>
                <div>
                  <h2 className="font-display text-base font-bold text-ink">
                    Double authentification
                  </h2>
                  <p className="text-caption text-muted">
                    Un code temporaire en plus du mot de passe, même si celui-ci est volé.
                  </p>
                </div>
              </div>

              {recoveryCodes && (
                <div className="mt-4 rounded-md border border-warning/30 bg-canvas p-4">
                  <p className="text-small font-semibold text-ink">
                    Codes de secours — à conserver maintenant, ils ne seront plus affichés.
                  </p>
                  <ul className="mt-2 grid grid-cols-2 gap-1.5 font-mono text-small text-primary-deep">
                    {recoveryCodes.map((code) => (
                      <li key={code}>{code}</li>
                    ))}
                  </ul>
                  <p className="mt-2 text-caption leading-4 text-muted">
                    Chaque code ne fonctionne qu'une seule fois, à la place du code à 6 chiffres.
                  </p>
                </div>
              )}

              {user.mfa_enabled ? (
                <div className="mt-4 space-y-3">
                  <p className="flex items-center gap-1.5 text-small font-medium text-primary-deep">
                    <Check aria-hidden="true" className="size-4" /> Active sur ce compte
                  </p>
                  <TextField
                    label="Code actuel pour désactiver"
                    name="mfa_disable_code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={mfaCode}
                    onChange={(event) => {
                      setMfaCode(event.target.value);
                      setMfaError(null);
                    }}
                    error={mfaError}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    loading={mfaLoading}
                    onClick={() => void turnOffMfa()}
                  >
                    Désactiver
                  </Button>
                </div>
              ) : mfaSetup ? (
                <div className="mt-4 space-y-3">
                  <p className="text-small leading-5 text-muted">
                    Ajoutez ce secret dans votre application d'authentification, puis saisissez le
                    code affiché.
                  </p>
                  <code className="block rounded-lg bg-canvas px-3 py-2 font-mono text-small break-all text-primary-deep">
                    {mfaSetup.secret}
                  </code>
                  <a
                    href={mfaSetup.otpauth_url}
                    className="inline-flex text-small font-medium text-primary hover:underline"
                  >
                    Ouvrir directement dans l'application
                  </a>
                  <TextField
                    label="Code à 6 chiffres"
                    name="mfa_code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={mfaCode}
                    onChange={(event) => {
                      setMfaCode(event.target.value);
                      setMfaError(null);
                    }}
                    error={mfaError}
                  />
                  <Button type="button" loading={mfaLoading} onClick={() => void confirmMfa()}>
                    Activer
                  </Button>
                </div>
              ) : (
                <div className="mt-4 space-y-2">
                  <Button
                    type="button"
                    variant="secondary"
                    loading={mfaLoading}
                    onClick={() => void beginMfaSetup()}
                  >
                    Activer la double authentification
                  </Button>
                  {mfaError && (
                    <p role="alert" className="text-small font-medium text-danger">
                      {mfaError}
                    </p>
                  )}
                </div>
              )}
            </section>
          </div>

          <div className="space-y-4">
            <section className="surface p-5">
              <h2 className="font-display text-base font-bold text-ink">Votre activité</h2>
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <div className="rounded-md bg-canvas p-3.5">
                  <p className="font-display text-heading font-extrabold text-primary-deep">
                    {stats.conversations}
                  </p>
                  <p className="mt-0.5 text-caption text-muted">Conversation(s)</p>
                </div>
                <div className="rounded-md bg-canvas p-3.5">
                  <p className="font-display text-heading font-extrabold text-primary-deep">
                    {stats.messages}
                  </p>
                  <p className="mt-0.5 text-caption text-muted">Message(s)</p>
                </div>
              </div>
              <p className="mt-3 text-caption leading-4 text-muted">
                Ces compteurs décrivent votre usage de l'application, pas votre état de santé.
              </p>
            </section>

            <section className="surface p-5">
              <h2 className="font-display text-base font-bold text-ink">Vos données</h2>
              <div className="mt-3 space-y-2">
                <button
                  type="button"
                  onClick={() => void exportData()}
                  disabled={exporting}
                  className="flex min-h-11 w-full items-center gap-2.5 rounded-md border border-line px-3.5 text-left text-small font-medium text-ink transition-colors hover:border-primary/30 hover:bg-primary-mist disabled:opacity-60"
                >
                  <Download aria-hidden="true" className="size-4 text-primary" />
                  {exporting ? "Préparation…" : "Exporter mes données (JSON)"}
                </button>
                <Link
                  to="/app/privacy"
                  className="flex min-h-11 items-center gap-2.5 rounded-md border border-line px-3.5 text-small font-medium text-ink transition-colors hover:border-primary/30 hover:bg-primary-mist"
                >
                  <ShieldCheck aria-hidden="true" className="size-4 text-primary" />
                  Confidentialité et documents
                  <ArrowUpRight aria-hidden="true" className="ml-auto size-3.5 text-muted" />
                </Link>
              </div>
            </section>

            <section className="rounded-card border border-danger/20 bg-surface p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="flex items-center gap-2 font-display text-base font-bold text-danger">
                    <AlertTriangle aria-hidden="true" className="size-4" />
                    Supprimer mon compte
                  </h2>
                  <p className="mt-2 text-small leading-5 text-muted">
                    Les conversations, messages et consentements sont supprimés. Cette action est
                    définitive et ne peut pas être annulée.
                  </p>
                </div>
                <img
                  src="/illustrations/empty-account.jpg"
                  alt=""
                  aria-hidden="true"
                  width={1024}
                  height={1024}
                  className="size-20 shrink-0 rounded-md object-cover mix-blend-multiply"
                />
              </div>
              <Button
                variant="danger"
                size="sm"
                className="mt-3"
                onClick={() => {
                  setDeleteOpen(true);
                  setDeleteError(null);
                  setDeletePassword("");
                  setDeleteConfirmation("");
                }}
              >
                <Trash2 aria-hidden="true" className="size-3.5" />
                Supprimer définitivement
              </Button>
            </section>

            <button
              type="button"
              onClick={() => {
                void logout().then(() => navigate("/", { replace: true }));
              }}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-line bg-surface text-body font-semibold text-muted transition-colors hover:border-danger/30 hover:text-danger"
            >
              <LogOut aria-hidden="true" className="size-4" />
              Se déconnecter
            </button>
          </div>
        </div>
      </div>

      <Dialog
        open={deleteOpen}
        title="Supprimer définitivement le compte ?"
        description="Toutes vos conversations et vos données associées seront supprimées. Saisissez votre mot de passe et le mot SUPPRIMER pour confirmer."
        confirmLabel="Supprimer mon compte"
        loading={deleting}
        confirmDisabled={deletePassword.length === 0 || deleteConfirmation !== "SUPPRIMER"}
        onConfirm={() => void deleteAccount()}
        onClose={() => setDeleteOpen(false)}
      >
        <div className="space-y-3">
          <TextField
            label="Mot de passe"
            type="password"
            name="delete_password"
            autoComplete="current-password"
            value={deletePassword}
            onChange={(event) => {
              setDeletePassword(event.target.value);
              setDeleteErrors((current) => ({ ...current, delete_password: null }));
            }}
            error={deleteErrors.delete_password}
          />
          <TextField
            label="Tapez SUPPRIMER"
            name="delete_confirmation"
            value={deleteConfirmation}
            onChange={(event) => {
              setDeleteConfirmation(event.target.value);
              setDeleteErrors((current) => ({ ...current, delete_confirmation: null }));
            }}
            placeholder="SUPPRIMER"
            error={deleteErrors.delete_confirmation}
          />
          {deleteError && (
            <p role="alert" className="text-small font-medium text-danger">
              {deleteError}
            </p>
          )}
          <p className="flex items-start gap-1.5 rounded-lg bg-canvas p-2.5 text-caption leading-4 text-muted">
            <Check aria-hidden="true" className="mt-0.5 size-3 shrink-0" />
            La suppression est immédiate en base. Les sauvegardes suivent la procédure de purge du
            service.
          </p>
        </div>
      </Dialog>
    </div>
  );
}
