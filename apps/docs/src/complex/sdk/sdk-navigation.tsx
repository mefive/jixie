import { useEffect, useRef, useState, type ReactNode } from 'react';

interface SdkNavigationProps {
  label: string;
  children: ReactNode;
}

/**
 * 在小屏上折叠目录，选择条目后将阅读位置交给正文。
 *
 * Collapse the SDK index on small screens and return focus to the selected entry.
 */
export function SdkNavigation({ label, children }: SdkNavigationProps) {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const media = window.matchMedia('(width < 960px)');
    const reset = () => setOpen(false);
    media.addEventListener('change', reset);

    return () => media.removeEventListener('change', reset);
  }, []);

  return (
    <div
      className="jx-docs-index"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          setOpen(false);
          toggle.current?.focus();
        }
      }}
    >
      <button
        type="button"
        ref={toggle}
        className="jx-docs-toggle"
        aria-expanded={open}
        aria-controls="sdk-nav"
        onClick={() => setOpen(!open)}
      >
        {label}
      </button>
      <nav
        id="sdk-nav"
        className="jx-docs-nav"
        aria-label={label}
        onClick={(event) => {
          const link = (event.target as Element).closest('a');
          if (!open || !link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
            return;
          }
          setOpen(false);
          if (link.hash) {
            requestAnimationFrame(() => {
              const section =
                document.getElementById(link.hash.slice(1)) ??
                document.querySelector<HTMLElement>('.jx-docs-main');
              if (section) {
                section.tabIndex = -1;
                section.focus({ preventScroll: true });
                section.scrollIntoView({ block: 'start' });
              }
            });
          }
        }}
      >
        {children}
      </nav>
    </div>
  );
}
