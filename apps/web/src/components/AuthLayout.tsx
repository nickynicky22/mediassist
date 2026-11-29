import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, BookOpenCheck, ShieldCheck, Sparkles } from "lucide-react";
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
      <aside className="relative hidden overflow-hidden bg-primary-deep px-12 py-10 text-white lg:flex lg:flex-col">
        <div
          aria-hidden="true"
          className="absolute -top-24 -left-20 size-96 rounded-full bg-brand/40 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="absolute right-[-10%] bottom-[-15%] size-[420px] rounded-full bg-primary-soft/15 blur-3xl"
        />
        <div className="relative">
          <Brand to="/" className="[&_span]:text-white" />
        </div>

        <div className="relative my-auto max-w-lg py-16">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11.5px] font-semibold tracking-wide text-white/90 uppercase">
            <Sparkles aria-hidden="true" className="size-3.5" />
            Pilote — 3 comptes
          </span>
          <h2 className="mt-6 font-display text-[38px] leading-[1.12] font-extrabold tracking-tight">
            Un espace calme pour comprendre, pas pour deviner.
          </h2>
          <p className="mt-5 max-w-md text-[14.5px] leading-7 text-white/70">
            MediAssist structure l'information, cite uniquement des sources validées et vous
            rappelle quand consulter. Il ne pose aucun diagnostic.
          </p>

          <ul className="mt-9 space-y-4">
            {[
              [ShieldCheck, "Conversations rattachées à votre compte"],
              [BookOpenCheck, "Sources vérifiées ou aucune source"],
              [Sparkles, "Urgence détectée par des règles, pas par le modèle"],
            ].map(([Icon, text]) => {
              const Component = Icon as typeof ShieldCheck;
              return (
                <li key={String(text)} className="flex items-start gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/10 text-white/85">
                    <Component aria-hidden="true" className="size-4" />
                  </span>
                  <span className="pt-1.5 text-[13.5px] leading-5 text-white/80">
                    {String(text)}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        <p className="relative max-w-md text-[11.5px] leading-5 text-white/50">
          MediAssist informe et oriente. Il ne remplace pas un professionnel de santé et ne garantit
          pas la détection de toutes les urgences.
        </p>
      </aside>

      <main className="flex min-h-dvh flex-col px-5 py-6 sm:px-10 lg:px-14">
        <div className="flex items-center justify-between">
          <div className="lg:hidden">
            <Brand to="/" />
          </div>
          <Link
            to="/"
            className="ml-auto inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-[13px] font-medium text-muted hover:text-primary-deep"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            Retour à l'accueil
          </Link>
        </div>

        <div className="mx-auto flex w-full max-w-[440px] flex-1 flex-col justify-center py-10">
          <h1 className="font-display text-[30px] leading-tight font-extrabold tracking-tight text-primary-deep">
            {title}
          </h1>
          <p className="mt-2 text-[14px] leading-6 text-muted">{subtitle}</p>
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-6">{footer}</div>}
        </div>

        <p className="mx-auto w-full max-w-[440px] text-center text-[11.5px] leading-5 text-muted">
          En cas d'urgence vitale, contactez immédiatement les secours de votre pays.
        </p>
      </main>
    </div>
  );
}
