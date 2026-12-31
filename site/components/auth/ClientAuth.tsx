"use client";

import dynamic from "next/dynamic";
import {
  Children,
  cloneElement,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { clerkEnabled } from "@/lib/auth-config";
import { SIGN_IN_INTENT_KEY, shouldLoadClerk } from "@/lib/auth/session-hint";

// Clerk (clerk-js plus its UI bundle, ~740 KB of JS) loads only when this page
// needs it: an existing session, a Clerk redirect callback, or a Sign in
// click (warmed on hover/focus). Everyone else gets plain buttons and a known
// signed-out state. ClerkProvider mounts as a sibling of the page, never a
// wrapper, so loading it later doesn't remount anything.
//
// Components here mirror the Clerk APIs this site used (useUser, SignInButton,
// UserButton) and work with or without AuthProvider above them.

export interface SignInOptions {
  forceRedirectUrl?: string;
  fallbackRedirectUrl?: string;
}

/** The part of the Clerk client this site calls. */
export interface ClerkHandle {
  openSignIn(options?: SignInOptions): void;
}

export interface ClerkSnapshot {
  clerk: ClerkHandle;
  isLoaded: boolean;
  isSignedIn: boolean;
  userId: string | null;
}

interface AuthContextValue {
  isLoaded: boolean;
  isSignedIn: boolean;
  userId: string | null;
  /** Clerk was asked for and hasn't finished loading. */
  loading: boolean;
  openSignIn(options?: SignInOptions): void;
  /** Start loading Clerk ahead of a likely Sign in click. */
  warm(): void;
  registerUserButton(node: HTMLElement): () => void;
}

const SIGNED_OUT: AuthContextValue = {
  isLoaded: true,
  isSignedIn: false,
  userId: null,
  loading: false,
  openSignIn: () => undefined,
  warm: () => undefined,
  registerUserButton: () => () => undefined,
};

const AuthContext = createContext<AuthContextValue>(SIGNED_OUT);

const ClerkBridge = dynamic(() => import("./ClerkBridge"), { ssr: false });

export function AuthProvider({ children }: { children: ReactNode }) {
  if (!clerkEnabled) return <>{children}</>;
  return <LazyClerkAuth>{children}</LazyClerkAuth>;
}

function readSignInIntent(): boolean {
  try {
    const intent = window.sessionStorage.getItem(SIGN_IN_INTENT_KEY) === "1";
    window.sessionStorage.removeItem(SIGN_IN_INTENT_KEY);
    return intent;
  } catch {
    return false;
  }
}

function rememberSignInIntent(): void {
  try {
    window.sessionStorage.setItem(SIGN_IN_INTENT_KEY, "1");
  } catch {
    // Storage blocked: a redirect sign-in may need a second click.
  }
}

function LazyClerkAuth({ children }: { children: ReactNode }) {
  // null until checked in the browser, so the server render and hydration agree.
  const [hinted, setHinted] = useState<boolean | null>(null);
  const [requested, setRequested] = useState(false);
  const [snapshot, setSnapshot] = useState<ClerkSnapshot | null>(null);
  const [userButtonHosts, setUserButtonHosts] = useState<HTMLElement[]>([]);
  const pendingSignIn = useRef<SignInOptions | null>(null);

  useEffect(() => {
    setHinted(
      shouldLoadClerk({
        cookie: document.cookie,
        search: window.location.search,
        hash: window.location.hash,
        signInIntent: readSignInIntent(),
      }),
    );
  }, []);

  const clerkLoaded = snapshot?.isLoaded === true;

  useEffect(() => {
    if (!snapshot || !snapshot.isLoaded || !pendingSignIn.current) return;
    const options = pendingSignIn.current;
    pendingSignIn.current = null;
    if (!snapshot.isSignedIn) snapshot.clerk.openSignIn(options);
  }, [snapshot]);

  const openSignIn = useCallback(
    (options: SignInOptions = {}) => {
      if (snapshot && snapshot.isLoaded) {
        snapshot.clerk.openSignIn(options);
        return;
      }
      pendingSignIn.current = options;
      rememberSignInIntent();
      setRequested(true);
    },
    [snapshot],
  );

  const warm = useCallback(() => setRequested(true), []);

  const registerUserButton = useCallback((node: HTMLElement) => {
    setUserButtonHosts((hosts) => (hosts.includes(node) ? hosts : [...hosts, node]));
    return () => setUserButtonHosts((hosts) => hosts.filter((host) => host !== node));
  }, []);

  const active = hinted === true || requested;

  const value = useMemo<AuthContextValue>(() => {
    // Until Clerk answers: no session hint means signed out, known now.
    const known = clerkLoaded ? snapshot : hinted === false ? { isLoaded: true, isSignedIn: false } : null;
    return {
      isLoaded: known?.isLoaded ?? false,
      isSignedIn: known?.isSignedIn ?? false,
      userId: known?.isSignedIn ? snapshot?.userId ?? null : null,
      loading: active && !clerkLoaded,
      openSignIn,
      warm,
      registerUserButton,
    };
  }, [active, clerkLoaded, hinted, openSignIn, registerUserButton, snapshot, warm]);

  return (
    <AuthContext.Provider value={value}>
      {children}
      {active ? <ClerkBridge onChange={setSnapshot} userButtonHosts={userButtonHosts} /> : null}
    </AuthContext.Provider>
  );
}

/** Same shape as Clerk's useUser() for the fields this site reads. */
export function useUser() {
  const { isLoaded, isSignedIn, userId } = useContext(AuthContext);
  return { isLoaded, isSignedIn, userId };
}

type TriggerProps = {
  onClick?: (event: MouseEvent<HTMLElement>) => void;
  onPointerEnter?: (event: PointerEvent<HTMLElement>) => void;
  onFocus?: (event: FocusEvent<HTMLElement>) => void;
  "aria-busy"?: boolean;
};

/**
 * Drop-in for Clerk's `<SignInButton mode="modal">`: wraps one button, loads
 * Clerk on hover/focus, opens the sign-in modal on click.
 */
export function SignInButton({
  children,
  forceRedirectUrl,
  fallbackRedirectUrl,
}: {
  children: ReactElement<TriggerProps>;
  /** Only the modal flow is supported. */
  mode?: "modal";
  forceRedirectUrl?: string;
  fallbackRedirectUrl?: string;
}) {
  const { openSignIn, warm, loading } = useContext(AuthContext);
  const [clicked, setClicked] = useState(false);
  const child = Children.only(children);
  const props = child.props;

  return cloneElement(child, {
    onClick: (event: MouseEvent<HTMLElement>) => {
      props.onClick?.(event);
      setClicked(true);
      openSignIn({ forceRedirectUrl, fallbackRedirectUrl });
    },
    onPointerEnter: (event: PointerEvent<HTMLElement>) => {
      props.onPointerEnter?.(event);
      warm();
    },
    onFocus: (event: FocusEvent<HTMLElement>) => {
      props.onFocus?.(event);
      warm();
    },
    "aria-busy": clicked && loading ? true : props["aria-busy"],
  });
}

/** Clerk's UserButton, rendered into this spot once Clerk has loaded. */
export function UserButton() {
  const { registerUserButton } = useContext(AuthContext);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    return registerUserButton(ref.current);
  }, [registerUserButton]);

  return <span ref={ref} style={{ display: "inline-flex" }} />;
}
