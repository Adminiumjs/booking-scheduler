/**
 * The customer surface's gate (`gate.ts`), drawn in place of a screen the
 * visitor may not see, with the header, the footer and the legal band round
 * it as on every page (the legal pages and "Cancel a contract" stay open):
 *
 *   - closed: "these booking pages are closed";
 *   - sign in: the page's own sign-in, with a word of why;
 *   - not invited: "ask the studio", its e-mail, and a way to sign in with
 *     another address.
 *
 * A rules screen (the skin contract's `gate`): a skin draws only the header
 * and the footer round it.
 */
import { useState } from "react";

import { useApp } from "../app.tsx";
import { leaving } from "../gate.ts";
import { Blank } from "../parts.tsx";
import SignIn from "./SignIn.tsx";

export default function GateScreen() {
  const { gate } = useApp();
  if (gate === "sign-in") return <SignIn gate />;
  if (gate === "not-member") return <NotInvited />;
  return <Closed />;
}

function Closed() {
  const { t } = useApp();
  return <Blank icon="lock" title={t("gateClosedTitle")} sub={t("gateClosedSub")} />;
}

function NotInvited() {
  const { t, studio, door, base } = useApp();
  const [busy, setBusy] = useState(false);
  /** Signed out here and on Adminium, then the page read again from the start: the sign-in's gate. */
  const other = async () => {
    setBusy(true);
    try {
      await door.signOut();
    } catch {
      // The session ends on its own; this tab forgets it either way.
    }
    leaving.to(`${base}/sign-in`);
  };
  return (
    <Blank icon="users" title={t("gateMemberTitle")} sub={t("gateMemberSub")}>
      {studio.email === "" ? null : (
        <a className="lm-btn primary mid" href={`mailto:${studio.email}`} dir="auto">
          {t("gateWrite")}
        </a>
      )}
      <button type="button" className="lm-link quiet" disabled={busy} onClick={() => void other()}>
        {t("gateOther")}
      </button>
    </Blank>
  );
}
