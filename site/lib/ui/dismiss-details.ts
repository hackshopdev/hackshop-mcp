/**
 * Makes a <details> disclosure menu behave like the English header menu:
 * Escape closes it and puts focus back on its <summary>, and a pointer press
 * outside it closes it. Returns a function that removes the listeners.
 */
export function dismissDetailsOnEscapeOrOutside(details: HTMLDetailsElement, doc: Document = document): () => void {
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || !details.open) return;
    event.preventDefault();
    details.open = false;
    details.querySelector<HTMLElement>("summary")?.focus();
  };
  const onPointer = (event: MouseEvent) => {
    if (details.open && !details.contains(event.target as Node | null)) details.open = false;
  };
  doc.addEventListener("keydown", onKey);
  doc.addEventListener("mousedown", onPointer);
  return () => {
    doc.removeEventListener("keydown", onKey);
    doc.removeEventListener("mousedown", onPointer);
  };
}
