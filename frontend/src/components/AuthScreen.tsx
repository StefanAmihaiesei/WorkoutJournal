type AuthScreenProps = {
  isRegister: boolean;
  busy: boolean;
  error: string;
  onToggleMode: (nextRegister: boolean) => void;
  onSubmit: (input: Record<string, FormDataEntryValue>) => void;
};

export default function AuthScreen({
  isRegister,
  busy,
  error,
  onToggleMode,
  onSubmit,
}: AuthScreenProps) {
  return (
    <div className="auth-shell">
      <header className="auth-topbar">
        <span className="mono-label">WJ—01 // JURNAL TEHNIC DE ANTRENAMENT</span>
        <span className="mono-label">RO / MULTI-CONT</span>
      </header>

      <div className="auth-grid">
        <section className="auth-spec" aria-label="Specificații jurnal">
          <div className="auth-spec__title-block">
            <p className="mono-label">INSTRUMENT DE ÎNREGISTRARE</p>
            <h1 className="auth-title">
              WORKOUT
              <br />
              JOURNAL
            </h1>
          </div>

          <dl className="spec-ledger">
            <div className="spec-row">
              <dt className="mono-label">01 / GREUTATE</dt>
              <dd>
                Total, pe ganteră, pe fiecare parte sau discuri + bară configurabilă per ședință.
              </dd>
            </div>
            <div className="spec-row">
              <dt className="mono-label">02 / CONFIRMARE</dt>
              <dd>
                Valorile precedente sunt precompletate ca referință. Doar seturile confirmate intră în istoric.
              </dd>
            </div>
            <div className="spec-row">
              <dt className="mono-label">03 / CONTINUITATE</dt>
              <dd>
                Salvare automată cu revizie și copie locală pentru reluarea antrenamentului neterminat.
              </dd>
            </div>
          </dl>
        </section>

        <section className="auth-panel" aria-label="Autentificare">
          <div className="auth-mode-tabs" role="tablist" aria-label="Mod acces">
            <button
              type="button"
              role="tab"
              aria-selected={!isRegister}
              className={!isRegister ? "auth-tab is-active" : "auth-tab"}
              onClick={() => onToggleMode(false)}
            >
              01 / Intră în jurnal
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isRegister}
              className={isRegister ? "auth-tab is-active" : "auth-tab"}
              onClick={() => onToggleMode(true)}
            >
              02 / Creează cont
            </button>
          </div>

          {error && (
            <div className="alert-bar" role="alert">
              <div className="alert-bar__text">
                <span className="alert-bar__tag">EROARE</span>
                <span>{error}</span>
              </div>
            </div>
          )}

          <form
            className="auth-form"
            onSubmit={(ev) => {
              ev.preventDefault();
              const input = Object.fromEntries(new FormData(ev.currentTarget));
              onSubmit(input);
            }}
          >
            <div className="form-header">
              <h2>{isRegister ? "CREEAZĂ UN CONT NOU" : "ACCES CONT EXISTENT"}</h2>
              <p className="mono-label">
                {isRegister
                  ? "SE INIȚIALIZEAZĂ CATALOGUL ȘI CELE 4 RUTINE DE BAZĂ"
                  : "INTRODU DATELE PENTRU ÎNCĂRCAREA JURNALULUI"}
              </p>
            </div>

            <label className="field">
              <span className="field-label">
                <span>UTILIZATOR</span>
                <span className="mono-label">3–40 CARACTERE</span>
              </span>
              <input
                name="username"
                required
                pattern="[a-zA-Z0-9._\-]{3,40}"
                autoComplete="username"
                placeholder="ex. stefan"
              />
            </label>

            <label className="field">
              <span className="field-label">
                <span>PAROLĂ</span>
                <span className="mono-label">MIN. 10 CARACTERE</span>
              </span>
              <input
                type="password"
                name="password"
                required
                minLength={10}
                maxLength={128}
                autoComplete={isRegister ? "new-password" : "current-password"}
                placeholder="Minimum 10 caractere"
              />
            </label>

            {isRegister && (
              <details className="import-details">
                <summary>
                  <span className="mono-label">OPȚIONAL // IMPORTĂ DATELE VECHI</span>
                </summary>
                <div className="import-details__body">
                  <label className="field">
                    <span className="field-label">
                      <span>COD LOCAL DE IMPORT</span>
                    </span>
                    <input
                      name="code"
                      type="password"
                      placeholder="Introdu codul local dacă preiei date existente"
                    />
                  </label>
                </div>
              </details>
            )}

            <div className="auth-actions">
              <button type="submit" disabled={busy} className="btn-accent auth-submit">
                {busy
                  ? "SE PROCESEAZĂ…"
                  : isRegister
                    ? "CREEAZĂ CONT"
                    : "CONECTARE"}
              </button>
              <button
                type="button"
                className="btn-ghost"
                disabled={busy}
                onClick={() => onToggleMode(!isRegister)}
              >
                {isRegister ? "Am deja cont" : "Creează un cont"}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
