import { useState, type ReactNode } from 'react';

/**
 * Renders the first page of a long list with a "Show more" button for the
 * rest, so a busy agency's pipeline doesn't mount hundreds of rows at once.
 * `wrap` places the button where it is valid markup, e.g. inside a table row.
 */
export function Paged<T>({
  items,
  pageSize = 20,
  children,
  wrap,
}: {
  items: T[];
  pageSize?: number;
  children: (visible: T[]) => ReactNode;
  wrap?: (button: ReactNode) => ReactNode;
}) {
  const [shown, setShown] = useState(pageSize);
  const remaining = items.length - shown;

  const button =
    remaining > 0 ? (
      <button type="button" onClick={() => setShown(n => n + pageSize)} className="btn-ghost h-8 w-full text-[13px]">
        Show {Math.min(pageSize, remaining)} more of {remaining}
      </button>
    ) : null;

  return (
    <>
      {children(items.slice(0, shown))}
      {button && (wrap ? wrap(button) : <div className="pt-2">{button}</div>)}
    </>
  );
}
