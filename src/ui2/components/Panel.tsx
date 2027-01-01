import { useId, type HTMLAttributes, type ReactNode } from 'react';
import { cx } from './utils';

export interface PanelProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  /** Small uppercase kicker above the title. */
  eyebrow?: ReactNode;
  /** Optional heading. When present the section is labelled by it. */
  title?: ReactNode;
  /** Content rendered on the right side of the header (icon buttons, chips…). */
  actions?: ReactNode;
  /** Optional footer row, separated by a top border. */
  footer?: ReactNode;
  /** Heading level for the title. Defaults to 2. */
  headingLevel?: 1 | 2 | 3 | 4 | 5 | 6;
  /** Stronger translucent glass treatment (blur + saturation). */
  glass?: boolean;
}

/**
 * Standard HUD surface with optional eyebrow/title/actions header and footer.
 * Renders a `<section>` labelled by its title for landmark navigation.
 */
export function Panel({
  eyebrow,
  title,
  actions,
  footer,
  headingLevel = 2,
  glass = false,
  className,
  children,
  ...rest
}: PanelProps) {
  const autoId = useId();
  const titleId = `nc-panel-title-${autoId}`;
  const HeadingTag = `h${headingLevel}` as 'h2';
  const hasHeader = Boolean(eyebrow || title || actions);

  return (
    <section
      {...rest}
      className={cx('nc-panel', glass && 'nc-panel--glass', className)}
      aria-labelledby={title ? titleId : rest['aria-labelledby']}
    >
      {hasHeader ? (
        <header className="nc-panel__header">
          <div className="nc-panel__titles">
            {eyebrow ? <div className="nc-panel__eyebrow">{eyebrow}</div> : null}
            {title ? (
              <HeadingTag id={titleId} className="nc-panel__title">
                {title}
              </HeadingTag>
            ) : null}
          </div>
          {actions ? <div className="nc-panel__actions">{actions}</div> : null}
        </header>
      ) : null}
      <div className="nc-panel__body">{children}</div>
      {footer ? <footer className="nc-panel__footer">{footer}</footer> : null}
    </section>
  );
}

/** Backwards-friendly named alias for the glass surface variant. */
export function GlassPanel(props: Omit<PanelProps, 'glass'>) {
  return <Panel {...props} glass />;
}
