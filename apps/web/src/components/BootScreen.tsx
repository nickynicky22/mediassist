/**
 * Écran affiché pendant la restauration de la session.
 * Des squelettes à la forme de l'écran cible, et rien d'autre :
 * un utilisateur qui attend 800 ms n'a pas besoin d'être rassuré.
 */
export function BootScreen() {
  return (
    <div
      className="flex min-h-dvh bg-canvas"
      role="status"
      aria-live="polite"
      aria-label="Chargement en cours"
    >
      <div className="hidden w-64 shrink-0 border-r border-line bg-surface px-4 py-5 lg:block">
        <div className="h-5 w-28 rounded-sm bg-line/70" />
        <div className="mt-8 space-y-3">
          {["w-full", "w-5/6", "w-4/6", "w-5/6"].map((width, index) => (
            <div key={index} className={`h-8 rounded-md bg-canvas ${width}`} />
          ))}
        </div>
      </div>

      <div className="mx-auto w-full max-w-3xl px-5 py-10">
        <div className="h-4 w-32 rounded-sm bg-line/70" />
        <div className="mt-4 h-8 w-2/3 rounded-sm bg-line/60" />

        <div className="mt-10 space-y-4">
          <div className="rounded-lg border border-line bg-surface p-5">
            <div className="h-3 w-1/3 rounded-sm bg-line/60" />
            <div className="mt-4 space-y-2.5">
              <div className="h-3 w-full rounded-sm bg-canvas" />
              <div className="h-3 w-11/12 rounded-sm bg-canvas" />
              <div className="h-3 w-3/4 rounded-sm bg-canvas" />
            </div>
          </div>
          <div className="rounded-lg border border-line bg-surface p-5">
            <div className="h-3 w-1/4 rounded-sm bg-line/60" />
            <div className="mt-4 space-y-2.5">
              <div className="h-3 w-10/12 rounded-sm bg-canvas" />
              <div className="h-3 w-2/3 rounded-sm bg-canvas" />
            </div>
          </div>
        </div>

        <p className="mt-8 text-small text-muted">Chargement…</p>
      </div>
    </div>
  );
}
