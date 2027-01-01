"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FocusEvent, type PointerEvent } from "react";
import {
  COMMUNITY_LINK,
  compactSavedHref,
  HEADER_CTA,
  NAV_GROUPS,
  navCurrent,
  navGroupFor,
  navHref,
  type Locale,
  type NavGroup,
  type NavPage,
} from "@/lib/ui/nav";
import { navLinkAttrs } from "@/lib/ui/nav-analytics";
import { dismissOnEscapeOrOutside, hoverPanel, leavePanel, pressPanel, type OpenPanel } from "@/lib/ui/nav-disclosure";
import { LanguageLink } from "./japanese/LanguageLink";
import { ProjectNav, useLocalProjectCount } from "./ProjectNav";
import styles from "./SiteHeader.module.css";

type NavMode = "inline" | "menu";

const MENU = "menu";
// Long enough to cross a neighbouring button, or to slip off the panel's
// edge, without anything opening or closing.
const HOVER_OPEN_MS = 80;
const HOVER_CLOSE_MS = 220;

const COPY = {
  en: { home: "hackshop home", primary: "Primary", menu: "Menu", search: "Search" },
  ja: { home: "hackshop ホーム", primary: "メインナビゲーション", menu: "メニュー", search: "検索" },
} as const;

// useLayoutEffect warns during server rendering; this runs only in the browser.
const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

// One flex row: brand (never shrinks), menu, utilities, Start a build. When
// the row doesn't fit it collapses into a menu button that opens a full-width
// panel. Before hydration a CSS breakpoint decides; after it, the row is
// measured so longer labels (a build count, a signed-in avatar) still never
// overlap the brand.
//
// Every panel is in the server HTML with `hidden`, so crawlers see all the
// links and hydration never adds or removes elements.
export function SiteHeaderBar({ locale, showCta }: { locale: Locale; showCta: boolean }) {
  const pathname = usePathname();
  const copy = COPY[locale];
  const [mode, setMode] = useState<NavMode | null>(null);
  const builds = useLocalProjectCount(pathname);
  const { count } = builds;
  const saved = compactSavedHref(locale, pathname, builds, showCta && mode === "menu");
  const [open, setOpen] = useState<OpenPanel>(null);
  const openId = open?.id ?? null;
  const headerRef = useRef<HTMLElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useBrowserLayoutEffect(() => {
    const inner = innerRef.current;
    if (!inner) return;
    const part = (name: string) => inner.querySelector<HTMLElement>(`[data-header-${name}]`);
    const brand = part("brand");
    const links = part("links");
    const utilities = part("utilities");
    const cta = part("cta");
    const find = part("search");
    if (!brand || !links || !utilities) return;
    // The links and utilities keep their natural width when collapsed, so
    // the same sum answers "would it fit" in both modes.
    const parts = [brand, links, utilities, find, cta].filter((node) => node !== null);
    const measure = () => {
      const gap = Number.parseFloat(window.getComputedStyle(inner).columnGap) || 0;
      const needed = parts.reduce((sum, node) => sum + node.offsetWidth, 0) + gap * (parts.length - 1);
      setMode(needed + 8 <= inner.clientWidth ? "inline" : "menu");
    };
    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const observer = new ResizeObserver(measure);
    for (const node of [inner, ...parts]) observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const change = useCallback((next: (current: OpenPanel) => OpenPanel, delay = 0) => {
    clearTimeout(hoverTimer.current);
    if (delay > 0) hoverTimer.current = setTimeout(() => setOpen(next), delay);
    else setOpen(next);
  }, []);
  const closeAll = useCallback(() => change(() => null), [change]);

  // Close on navigation, and when the row switches between menu and inline.
  useEffect(() => closeAll(), [pathname, mode, closeAll]);
  useBrowserLayoutEffect(() => {
    if (openId === MENU && menuRef.current) menuRef.current.scrollTop = 0;
  }, [openId]);
  useEffect(() => () => clearTimeout(hoverTimer.current), []);

  useEffect(() => {
    if (!openId) return;
    const header = headerRef.current;
    return dismissOnEscapeOrOutside({
      contains: (target) => [...(header?.querySelectorAll(`[data-disclosure="${openId}"]`) ?? [])].some((node) => node.contains(target)),
      close: (returnFocus) => {
        closeAll();
        // Opened by hover while typing elsewhere: leave the caret alone.
        const active = document.activeElement;
        const elsewhere = active !== null && active !== document.body && !header?.contains(active);
        if (returnFocus && !elsewhere) header?.querySelector<HTMLElement>(`[data-disclosure-button="${openId}"]`)?.focus();
      },
    });
  }, [openId, closeAll]);

  const closeOnBlur = (event: FocusEvent<HTMLElement>) => {
    const next = event.relatedTarget;
    if (next && !event.currentTarget.contains(next)) closeAll();
  };

  const currentGroup = navGroupFor(pathname);
  const community = {
    href: navHref(COMMUNITY_LINK, locale),
    "aria-current": navCurrent(pathname, COMMUNITY_LINK.href),
    onClick: closeAll,
  };

  return (
    <header className={styles.header} data-site-header ref={headerRef}>
      <div className={styles.inner} ref={innerRef} data-nav={mode ?? undefined} data-saved-link={saved ? "yes" : undefined}>
        <Link className={styles.brand} href={locale === "ja" ? "/ja" : "/"} aria-label={copy.home} onClick={closeAll} data-header-brand>
          <span className={styles.mark} aria-hidden="true" />
          hackshop
        </Link>
        <div className={styles.row} data-header-nav>
          <nav className={styles.links} aria-label={copy.primary} data-header-links>
            {NAV_GROUPS.map((group) => {
              const expanded = openId === group.id;
              const panelId = `nav-panel-${group.id}`;
              return (
                <div
                  key={group.id}
                  className={styles.group}
                  data-disclosure={group.id}
                  onPointerEnter={(event: PointerEvent) => {
                    if (event.pointerType === "touch") return;
                    change((current) => hoverPanel(current, group.id), HOVER_OPEN_MS);
                  }}
                  onPointerLeave={(event: PointerEvent) => {
                    if (event.pointerType === "touch") return;
                    change((current) => leavePanel(current, group.id), HOVER_CLOSE_MS);
                  }}
                  onBlur={closeOnBlur}
                >
                  <button
                    type="button"
                    className={styles.groupButton}
                    aria-expanded={expanded}
                    aria-controls={panelId}
                    data-current={currentGroup === group.id || undefined}
                    data-disclosure-button={group.id}
                    onClick={() => change((current) => pressPanel(current, group.id))}
                  >
                    {group.label[locale]}
                    <Chevron />
                  </button>
                  <div id={panelId} className={styles.panel} hidden={!expanded} data-header-panel={group.id}>
                    <PanelLinks group={group} locale={locale} location="header" pathname={pathname} onNavigate={closeAll} />
                  </div>
                </div>
              );
            })}
            <Link className={styles.topLink} {...community} {...navLinkAttrs("header", COMMUNITY_LINK.label.en, locale)}>
              {COMMUNITY_LINK.label[locale]}
            </Link>
          </nav>
          <div className={styles.utilities} data-header-utilities>
            <LanguageLink to={locale === "ja" ? "en" : "ja"} />
            <ProjectNav locale={locale} count={count} />
          </div>
        </div>
        <Link
          className={styles.search}
          href={locale === "ja" ? "/ja/search" : "/search"}
          aria-label={copy.search}
          aria-current={navCurrent(pathname, "/search")}
          onClick={closeAll}
          prefetch={false}
          data-header-search
        >
          <SearchIcon />
        </Link>
        {saved && (
          <Link
            href={saved}
            onClick={closeAll}
            prefetch={false}
            data-compact-saved="yes"
            className={styles.saved}
            aria-label={locale === "ja" ? "保存済みの工作" : "Saved builds"}
            {...navLinkAttrs("header", "Saved builds", locale)}
          >
            {locale === "ja" ? "保存済み" : "Saved"}
          </Link>
        )}
        {showCta ? (
          <Link
            className={styles.cta}
            href={navHref(HEADER_CTA, locale)}
            onClick={closeAll}
            aria-label={saved ? HEADER_CTA.label[locale] : undefined}
            data-testid="header-start-build"
            data-header-cta
            {...navLinkAttrs("header", HEADER_CTA.label.en, locale)}
          >
            {saved ? (
              <>
                <span className={styles.startFull}>{HEADER_CTA.label[locale]}</span>
                <span className={styles.startShort}>{locale === "ja" ? "始める" : "Start"}</span>
              </>
            ) : HEADER_CTA.label[locale]}
          </Link>
        ) : null}
        <button
          type="button"
          className={styles.menuButton}
          aria-expanded={openId === MENU}
          aria-controls="site-menu"
          onClick={() => change((current) => pressPanel(current, MENU))}
          data-disclosure={MENU}
          data-disclosure-button={MENU}
          data-header-menu-button
        >
          <MenuIcon open={openId === MENU} />
          <span>{copy.menu}</span>
        </button>
      </div>
      <div id="site-menu" ref={menuRef} className={styles.menu} hidden={openId !== MENU} data-disclosure={MENU} data-header-menu>
        <nav aria-label={copy.menu} className={styles.menuNav}>
          <div className={styles.menuUtilities}>
            <ProjectNav locale={locale} count={count} variant="panel" onNavigate={closeAll} />
            <LanguageLink to={locale === "ja" ? "en" : "ja"} />
          </div>
          <div className={styles.menuGroups}>
            {NAV_GROUPS.map((group) => (
              <section key={group.id} aria-labelledby={`site-menu-${group.id}`}>
                <div id={`site-menu-${group.id}`} className={styles.menuHeading} data-current={currentGroup === group.id || undefined}>
                  {group.label[locale]}
                </div>
                <PanelLinks group={group} locale={locale} location="menu" pathname={pathname} onNavigate={closeAll} />
              </section>
            ))}
          </div>
          <Link className={styles.menuCommunity} {...community} prefetch={false} {...navLinkAttrs("menu", COMMUNITY_LINK.label.en, locale)}>
            {COMMUNITY_LINK.label[locale]}
          </Link>
        </nav>
      </div>
    </header>
  );
}

function PanelLinks({ group, locale, location, pathname, onNavigate }: {
  group: NavGroup;
  locale: Locale;
  location: "header" | "menu";
  pathname: string | null;
  onNavigate: () => void;
}) {
  return (
    <ul className={styles.list}>
      {group.links.map((link: NavPage) => (
        <li key={link.href}>
          <Link
            className={styles.item}
            href={navHref(link, locale)}
            hrefLang={locale === "ja" && link.englishOnly ? "en" : undefined}
            prefetch={location === "menu" ? false : undefined}
            onClick={onNavigate}
            aria-current={navCurrent(pathname, link.href)}
            {...navLinkAttrs(location, link.label.en, locale)}
          >
            <span className={styles.itemLabel}>{link.label[locale]}</span>
            <span className={styles.itemText}>{link.description[locale]}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Chevron() {
  return (
    <svg className={styles.chevron} width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
      <path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
      <path d="M9 3.5a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11Zm4.2 9.7 3.8 3.8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function MenuIcon({ open }: { open: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      {open ? (
        <path d="M4 4l10 10M14 4 4 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      ) : (
        <path d="M3 5h12M3 9h12M3 13h12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      )}
    </svg>
  );
}
