/**
 * WHAT THE BUILT-IN SKINS' DRAWINGS SHARE: a route id's link, an address in
 * lines, the studio's mark, the jump to the services, a service's length as a
 * share of the longest. Each reads only the slot's props (`../skin/props.ts`)
 * and the page's own parts; never the studio's rows.
 */
import { Fragment, type CSSProperties, type ReactNode } from "react";

import { A } from "../app.tsx";
import { Icon } from "../parts.tsx";
import type { Image, Link } from "../skin/props.ts";
import { pathOfRoute } from "../skin/routes.ts";

/** A route id's link, as the page's own `A`. */
export function To({ link, className, children, label, style }: { link: Link; className?: string; children?: ReactNode; label?: string; style?: CSSProperties }) {
  return (
    <A to={pathOfRoute(link.to) ?? "/"} {...(className === undefined ? {} : { className })} {...(label === undefined ? {} : { "aria-label": label })} {...(style === undefined ? {} : { style })}>
      {children ?? link.label}
    </A>
  );
}

/**
 * A link the page checked (`theme.ts`): one of the studio's pages by its route id, through the page's own `A`, or an
 * `https:` or `mailto:` address as it is. A route id the page doesn't know draws its words with no link.
 */
export function Target({ to, className, children }: { to: string; className?: string; children: ReactNode }) {
  const named = className === undefined ? {} : { className };
  if (/^(https|mailto):/i.test(to)) {
    return (
      <a href={to} {...named} {...(to.startsWith("https:") ? { rel: "noopener noreferrer" } : {})}>
        {children}
      </a>
    );
  }
  const path = pathOfRoute(to);
  return path === null ? (
    <span {...named}>{children}</span>
  ) : (
    <A to={path} {...named}>
      {children}
    </A>
  );
}

/**
 * The studio's own footer lines (Settings › Skin): its contact lines, then its pages elsewhere, each skin in its own
 * classes. Nothing at all while it has set none, so a footer draws as it always did.
 */
export function OwnLines({ contact, social, textClass, linkClass }: { contact: readonly string[]; social: readonly { label: string; to: string }[]; textClass: string; linkClass: string }) {
  return (
    <>
      {contact.length === 0 ? null : (
        <p className={`${textClass} lm-own-lines`}>
          <Lines lines={contact} />
        </p>
      )}
      {social.length === 0 ? null : (
        <ul className="lm-social">
          {social.map((link) => (
            <li key={`${link.label} ${link.to}`}>
              <Target to={link.to} className={linkClass}>
                {link.label}
              </Target>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** A route id (`book:<service>`) as the page's address. */
export const pathOf = (to: string, or = "/"): string => pathOfRoute(to) ?? or;

/** An address, a line each, each line its own direction. */
export function Lines({ lines }: { lines: readonly string[] }) {
  return (
    <>
      {lines.map((line, i) => (
        <Fragment key={i}>
          {i > 0 ? <br /> : null}
          <bdi>{line}</bdi>
        </Fragment>
      ))}
    </>
  );
}

/** The studio's logo where it has one; nothing where it has none (the new skins draw the name alone). */
export function Logo({ logo, className }: { logo: Image; className: string }) {
  return logo === null ? null : <img className={className} src={logo.url} alt="" />;
}

/** "See services": the home page's services part, scrolled to as Studio's hero does. */
export function SeeServices({ className, children }: { className: string; children: ReactNode }) {
  return (
    <a
      href="#lm-services"
      className={className}
      onClick={(e) => {
        e.preventDefault();
        document.getElementById("lm-services")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }}
    >
      {children}
      <Icon name="arrow-right" size={16} />
    </a>
  );
}

/** A length's minutes as the figure says them ("60 min" → 60); null where it says none. */
export function minutesOf(duration: string): number | null {
  const m = /\d+/.exec(duration);
  return m === null ? null : Number(m[0]);
}

/** Each length as a share of the longest, a whole percentage (a skin's bar); null where it is not a number. */
export function shareOf(duration: string, longest: number): string | null {
  const n = minutesOf(duration);
  return n === null || longest <= 0 ? null : `${String(Math.max(6, Math.round((n / longest) * 100)))}%`;
}

/** A row of stars as a screen reader hears it, drawn as five characters, the given number filled. */
export function StarRow({ stars, label, className }: { stars: string; label: string; className: string }) {
  const n = Math.max(0, Math.min(5, Number(stars) || 0));
  return (
    <span role="img" aria-label={label} className={className}>
      <span aria-hidden="true" className="lm-sk-star-on">
        {"★".repeat(n)}
      </span>
      <span aria-hidden="true" className="lm-sk-star-off">
        {"★".repeat(5 - n)}
      </span>
    </span>
  );
}
