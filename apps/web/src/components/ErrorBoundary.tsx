import { Component, type ErrorInfo, type ReactNode } from "react";
import { Brand } from "./Brand";
import { Button } from "./ui/Button";

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * Dernier filet de sécurité de l'interface : une erreur de rendu ne doit pas
 * laisser une page blanche. Aucun contenu médical n'est journalisé ici.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("ui_render_error", error, info.componentStack);
  }

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="grid min-h-dvh place-items-center bg-canvas px-5">
        <div className="surface w-full max-w-md p-8 text-center">
          <div className="flex justify-center">
            <Brand />
          </div>
          <img
            src="/illustrations/error-500.jpg"
            alt=""
            aria-hidden="true"
            width={1024}
            height={1024}
            className="mt-6 h-32 w-full rounded-md object-cover object-center mix-blend-multiply"
          />
          <h1 className="mt-4 font-display text-title font-bold text-primary-deep">
            L'affichage s'est interrompu
          </h1>
          <p className="mt-2 text-body leading-6 text-muted">
            Une erreur inattendue a empêché cette page de s'afficher. Vos conversations ne sont pas
            perdues : rechargez la page pour reprendre.
          </p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Button onClick={() => window.location.reload()}>Recharger la page</Button>
            <a
              href="/"
              className="inline-flex min-h-11 items-center justify-center rounded-md border border-line bg-surface px-4 text-body font-semibold text-ink hover:border-primary/40 hover:bg-primary-mist"
            >
              Revenir à l'accueil
            </a>
          </div>
          <p className="mt-5 text-caption leading-5 text-muted">
            Si le problème persiste, signalez-le à l'administrateur en précisant l'heure.
          </p>
        </div>
      </div>
    );
  }
}
