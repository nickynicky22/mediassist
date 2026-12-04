import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Brand } from "./Brand";

export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-canvas lg:grid lg:grid-cols-[1.05fr_0.95fr]">
      <aside className="relative hidden lg:block">
        <img
          src="/photos/p2-table.webp"
          alt="Carnet, tasse en céramique et téléphone posés sur une table en bois clair"
          width={896}
          height={1200}
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-primary-deep/90 via-primary-deep/45 to-primary-deep/20"
        />

        <div className="page-enter relative flex h-full flex-col justify-between px-12 py-10 text-white">
          <Link
            to="/"
            aria-label="MediAssist, accueil"
            className="inline-flex items-center gap-2.5 rounded-md text-white"
          >
            <img
              src="/brand/logo-mono-white.svg"
              alt=""
              width={64}
              height={64}
              className="size-8"
            />
            <span className="font-display text-title font-medium tracking-[-0.03em]">
              MediAssist
            </span>
          </Link>

          <div className="max-w-md">
            <h2 className="text-display leading-tight">
              Un espace pour comprendre, pas pour deviner.
            </h2>
            <p className="mt-4 text-body leading-6 text-white/80">
              MediAssist structure l'information, cite uniquement des sources validées et rappelle
              quand consulter. Il ne pose aucun diagnostic.
            </p>
          </div>

          <p className="max-w-sm text-caption leading-5 text-white/60">
            MediAssist informe et oriente. Il ne remplace pas un professionnel de santé et ne
            garantit pas la détection de toutes les urgences.
          </p>
        </div>
      </aside>

      <main className="flex min-h-dvh flex-col px-5 py-6 sm:px-10 lg:px-14">
        <div className="flex items-center justify-between">
          <div className="lg:hidden">
            <Brand to="/" />
          </div>
          <Link
            to="/"
            className="ml-auto inline-flex items-center gap-2 rounded-sm px-2 py-1.5 text-small text-muted hover:text-primary-deep"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            Retour à l'accueil
          </Link>
        </div>

        <div className="page-enter mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-10">
          <h1 className="text-display text-primary-deep">{title}</h1>
          <p className="mt-2 text-body leading-6 text-muted">{subtitle}</p>
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-6">{footer}</div>}
        </div>

        <p className="mx-auto w-full max-w-[420px] text-center text-caption leading-5 text-muted">
          En cas d'urgence vitale, contactez immédiatement les secours de votre pays.
        </p>
      </main>
    </div>
  );
}
