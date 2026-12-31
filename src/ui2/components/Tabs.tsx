import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { Icon } from './Icon';
import type { IconName } from './icons';
import { cx, nextEnabledIndex } from './utils';

export interface TabItem {
  id: string;
  label: ReactNode;
  icon?: IconName;
  disabled?: boolean;
}

export interface TabsProps {
  tabs: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  /** Panel content keyed by tab id. When provided, the active panel renders below the list. */
  panels?: Record<string, ReactNode>;
  orientation?: 'horizontal' | 'vertical';
  /** Accessible name for the tablist (prefer a visible heading + aria-labelledby otherwise). */
  'aria-label'?: string;
  className?: string;
}

/**
 * Accessible tab set. Implements the WAI-ARIA tabs pattern: roving tabindex,
 * Arrow/Home/End navigation with automatic activation, and linked tab panels.
 */
export function Tabs({
  tabs,
  activeId,
  onChange,
  panels,
  orientation = 'horizontal',
  className,
  ...rest
}: TabsProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const activeIndex = Math.max(0, tabs.findIndex(tab => tab.id === activeId));
  const rovingIndex = tabs[activeIndex]?.disabled
    ? tabs.findIndex(tab => !tab.disabled)
    : activeIndex;
  const safeRoving = rovingIndex < 0 ? 0 : rovingIndex;

  const tabDomId = (id: string) => `nc-tab-${uid}-${id}`;
  const panelDomId = (id: string) => `nc-tabpanel-${uid}-${id}`;

  const move = (event: KeyboardEvent<HTMLDivElement>, target: number) => {
    event.preventDefault();
    const tab = tabs[target];
    tabRefs.current[target]?.focus();
    if (tab && !tab.disabled && tab.id !== activeId) onChange(tab.id);
  };

  const onListKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const horizontal = orientation === 'horizontal';
    const prev = horizontal ? 'ArrowLeft' : 'ArrowUp';
    const next = horizontal ? 'ArrowRight' : 'ArrowDown';
    const disabledAt = (index: number) => Boolean(tabs[index]?.disabled);

    if (event.key === next) {
      const target = nextEnabledIndex(safeRoving, tabs.length, disabledAt, 1);
      if (target >= 0) move(event, target);
    } else if (event.key === prev) {
      const target = nextEnabledIndex(safeRoving, tabs.length, disabledAt, -1);
      if (target >= 0) move(event, target);
    } else if (event.key === 'Home') {
      const target = nextEnabledIndex(-1, tabs.length, disabledAt, 1);
      if (target >= 0) move(event, target);
    } else if (event.key === 'End') {
      const target = nextEnabledIndex(0, tabs.length, disabledAt, -1);
      if (target >= 0) move(event, target);
    }
  };

  const activeTab = tabs[activeIndex];
  const activePanel = panels && activeTab ? panels[activeTab.id] : undefined;

  return (
    <div className={cx('nc-tabs', `nc-tabs--${orientation}`, className)}>
      <div
        role="tablist"
        aria-label={rest['aria-label']}
        aria-orientation={orientation}
        className="nc-tabs__list"
        onKeyDown={onListKeyDown}
      >
        {tabs.map((tab, index) => {
          const selected = tab.id === activeId;
          return (
            <button
              key={tab.id}
              ref={element => {
                tabRefs.current[index] = element;
              }}
              type="button"
              role="tab"
              id={tabDomId(tab.id)}
              aria-selected={selected}
              aria-controls={panels ? panelDomId(tab.id) : undefined}
              aria-disabled={tab.disabled || undefined}
              tabIndex={index === safeRoving ? 0 : -1}
              disabled={tab.disabled}
              className={cx('nc-tab', selected && 'is-active')}
              onClick={() => {
                if (!tab.disabled) onChange(tab.id);
              }}
            >
              {tab.icon ? <Icon name={tab.icon} size={16} aria-hidden="true" /> : null}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
      {panels && activeTab ? (
        <div
          role="tabpanel"
          id={panelDomId(activeTab.id)}
          aria-labelledby={tabDomId(activeTab.id)}
          className="nc-tabs__panel"
          tabIndex={0}
        >
          {activePanel}
        </div>
      ) : null}
    </div>
  );
}
