/**
 * What stands in for a page that could not be drawn: a line and "Load again".
 * A booking page or a desk left open while the app was updated may ask for a
 * file that is gone, and without this it goes blank. Each side gives its own
 * words; the box needs nothing else of the side but its colours.
 */
import { Component, type ReactNode } from "react";

export interface AgainWords {
  title: string;
  body: string;
  again: string;
}

export class Catch extends Component<{ children: ReactNode; words: () => AgainWords; again?: () => void }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }
  override render(): ReactNode {
    return this.state.failed ? <LoadAgain useWords={this.props.words} again={this.props.again ?? (() => window.location.reload())} /> : this.props.children;
  }
}

function LoadAgain({ useWords, again }: { useWords: () => AgainWords; again: () => void }) {
  const words = useWords();
  return (
    <main role="alert" data-load-again="" style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24, background: "var(--bg)", color: "var(--fg)", fontFamily: "var(--font-sans, system-ui, sans-serif)" }}>
      <div style={{ maxWidth: 440, textAlign: "center" }}>
        <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800, letterSpacing: "-.02em" }}>{words.title}</h1>
        <p style={{ margin: "10px 0 18px", fontSize: 14.5, lineHeight: 1.5, color: "var(--fg-muted)" }}>{words.body}</p>
        <button type="button" className="lm-btn primary lm-btn--primary" onClick={again}>
          {words.again}
        </button>
      </div>
    </main>
  );
}
