import { Component, type ErrorInfo, type ReactNode } from "react";

type Props = { children: ReactNode };
type State = { message: string | null };

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { message: null };

  static getDerivedStateFromError(error: Error): State {
    return { message: error.message || "Eroare neașteptată în interfață." };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("WorkoutJournal UI fault:", error, info);
  }

  render() {
    if (!this.state.message) return this.props.children;
    return (
      <div className="fault-screen" role="alert">
        <div className="fault-box">
          <p className="mono-label">EROARE INTERFAȚĂ // RECUPERARE</p>
          <h1>STARE INVALIDĂ DETECTATĂ</h1>
          <p className="fault-msg">{this.state.message}</p>
          <div className="fault-actions">
            <button className="btn-accent" onClick={() => location.reload()}>
              Reîncarcă aplicația
            </button>
          </div>
        </div>
      </div>
    );
  }
}
