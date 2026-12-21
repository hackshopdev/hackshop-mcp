// How the header's panels open and close. Pure state changes plus one
// document listener, so the rules can be tested without a browser. Only one
// panel is open at a time; the phone menu counts as one of them.

/** The open panel. Pinned: opened by a click or key press, so moving the mouse away leaves it open. */
export type OpenPanel = { id: string; pinned: boolean } | null;

/** The mouse rests on a group: open it, unless it is already open. */
export function hoverPanel(open: OpenPanel, id: string): OpenPanel {
  return open?.id === id ? open : { id, pinned: false };
}

/** The mouse left a group: close it if hover was what opened it. */
export function leavePanel(open: OpenPanel, id: string): OpenPanel {
  return open?.id === id && !open.pinned ? null : open;
}

/**
 * The button was clicked or pressed. A click on a panel that hover just
 * opened keeps it open (people hover and click in one move); the next click
 * closes it.
 */
export function pressPanel(open: OpenPanel, id: string): OpenPanel {
  return open?.id === id && open.pinned ? null : { id, pinned: true };
}

/**
 * While a panel is open: Escape closes it (`close(true)` puts focus back on
 * its button) and a press outside closes it (`close(false)`). Returns a
 * function that removes the listeners.
 */
export function dismissOnEscapeOrOutside(
  { contains, close }: { contains: (target: Node | null) => boolean; close: (returnFocus: boolean) => void },
  doc: Document = document,
): () => void {
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    close(true);
  };
  const onPointer = (event: MouseEvent) => {
    if (!contains(event.target as Node | null)) close(false);
  };
  doc.addEventListener("keydown", onKey);
  doc.addEventListener("mousedown", onPointer);
  return () => {
    doc.removeEventListener("keydown", onKey);
    doc.removeEventListener("mousedown", onPointer);
  };
}
