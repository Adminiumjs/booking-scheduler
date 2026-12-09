/**
 * One of the studio's pages, at `/pages/<address>`, inside the page's header
 * and footer and in the skin it wears.
 *
 * A Landing page the owner made on the dashboard, as Adminium serves it to
 * this install (`_pages/`, the Landing pages add-on attached and switched
 * on), drawn by the skin kit's page renderer; where there is none at that
 * address, the worn skin package's own page of that address; else the page's
 * own "that page isn't here". A draft, a page switched off and a page nobody
 * made are the same answer. The Landing page wins an address both have: the
 * owner switches it off to show the skin's. The kit checks every document
 * again before it draws it, draws text as text, and takes pictures and links
 * only through the page (`pictureUrl`, `SkinLink`). Never in a frame
 * (`FRAMED_SCREENS`), and with no Landing pages add-on the screen is the 404.
 */
import { shopPageHead } from "@adminiumjs/skin-kit";
import { PageView, SkinPage } from "@adminiumjs/skin-kit/react";
import "@adminiumjs/skin-kit/page.css";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Camera,
  Check,
  ChevronRight,
  Clock,
  Coffee,
  Gift,
  Heart,
  Home,
  Info,
  Leaf,
  Lock,
  Mail,
  MapPin,
  Menu,
  Move,
  Music,
  Phone,
  Scissors,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  ThumbsUp,
  Truck,
  Users,
  Utensils,
  VolumeX,
  Wind,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useContext, useEffect, useState, type ReactNode } from "react";

import { useApp } from "../app.tsx";
import type { ServedPage } from "../door.ts";
import { PAGE_ADDRESS } from "../route.ts";
import { NotFound } from "../Root.tsx";
import { SkinLink } from "../skin/kit.tsx";
import { SkinPagesContext } from "../skin/pages.ts";
import { pageRoute } from "../skin/routes.ts";

/** A page's icons: the kit's closed list (the site format's thirty-four), each one of the page's own. */
const PAGE_ICONS: Readonly<Record<string, LucideIcon>> = {
  check: Check,
  star: Star,
  heart: Heart,
  "shield-check": ShieldCheck,
  clock: Clock,
  calendar: Calendar,
  "map-pin": MapPin,
  phone: Phone,
  mail: Mail,
  truck: Truck,
  leaf: Leaf,
  sparkles: Sparkles,
  zap: Zap,
  wind: Wind,
  "volume-x": VolumeX,
  move: Move,
  users: Users,
  wrench: Wrench,
  "thumbs-up": ThumbsUp,
  lock: Lock,
  // The site format's own, after the Landing pages' twenty.
  "arrow-right": ArrowRight,
  "arrow-left": ArrowLeft,
  "chevron-right": ChevronRight,
  menu: Menu,
  search: Search,
  "shopping-bag": ShoppingBag,
  utensils: Utensils,
  coffee: Coffee,
  scissors: Scissors,
  camera: Camera,
  music: Music,
  gift: Gift,
  home: Home,
  info: Info,
};

function pageIcon(name: string, className: string | undefined): ReactNode {
  const Drawn = Object.hasOwn(PAGE_ICONS, name) ? PAGE_ICONS[name] : undefined;
  return Drawn === undefined ? null : (
    <span className={className}>
      <Drawn size={20} aria-hidden="true" />
    </span>
  );
}

/** A picture's address as the read gave it (its `file`): only a path on this site, which the kit checks again. */
const sitePath = (file: string): string | null => (file.startsWith("/") && !file.startsWith("//") && !file.includes("\\") ? file : null);

type Read = { state: "reading" } | { state: "found"; page: ServedPage } | { state: "none" };

export default function Page() {
  const { t, door, route, frame, studio } = useApp();
  const address = route.address ?? "";
  const skinPages = useContext(SkinPagesContext);
  const [read, setRead] = useState<Read>({ state: "reading" });

  useEffect(() => {
    let live = true;
    const pages = door.pages?.() ?? null;
    if (pages === null) {
      setRead({ state: "none" });
      return;
    }
    void pages.page(address).then((page) => {
      if (live) setRead(page === null ? { state: "none" } : { state: "found", page });
    });
    return () => {
      live = false;
    };
  }, [address, door]);

  // The page's title in the tab while it shows, where the tab is the page's own.
  const title = read.state === "found" ? (shopPageHead(read.page)?.title ?? null) : null;
  useEffect(() => {
    if (frame !== null || title === null) return;
    document.title = title;
    return () => {
      document.title = studio.name;
    };
  }, [title, frame, studio.name]);

  if (read.state === "reading") {
    return (
      <main id="lm-main" className="lm-narrow-page lm-owner-page" aria-busy="true">
        <span className="lm-sr">{t("loading")}</span>
        <div className="lm-skel" style={{ height: 220, borderRadius: "var(--radius-card)" }} />
      </main>
    );
  }
  if (read.state === "none") {
    // No Landing page here: the worn skin package's own page of this address, if it has one; else the 404.
    if (!skinPages.some((p) => p.address === address)) return <NotFound />;
    return (
      <main id="lm-main" className="lm-narrow-page lm-owner-page">
        <SkinPage address={address} fallback={<NotFound bare />} />
      </main>
    );
  }
  const page = read.page;
  return (
    <main id="lm-main" className="lm-narrow-page lm-owner-page">
      <PageView
        page={page}
        kind="served"
        pictureUrl={sitePath}
        // Another page by its address, followed by the page's own router.
        pageRoute={(key) => (PAGE_ADDRESS.test(key) ? pageRoute(key) : null)}
        renderLink={(props) => <SkinLink {...props} />}
        renderIcon={pageIcon}
        fallback={<NotFound bare />}
      />
    </main>
  );
}
