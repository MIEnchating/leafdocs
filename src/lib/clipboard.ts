export async function copyText(text: string, container: HTMLElement) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // The browser can expose the Clipboard API while denying this write.
    }
  }
  const field = document.createElement("textarea");
  const focused = document.activeElement as HTMLElement | null;
  field.value = text;
  field.style.cssText = "position:fixed;opacity:0;pointer-events:none";
  container.append(field);
  try {
    field.select();
    if (!document.execCommand("copy")) throw new Error("Copy unavailable");
  } finally {
    field.remove();
    focused?.focus({ preventScroll: true });
  }
}
