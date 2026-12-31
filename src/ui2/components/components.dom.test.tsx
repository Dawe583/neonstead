// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import {
  Badge,
  Button,
  Chip,
  Divider,
  Icon,
  IconButton,
  Meter,
  Modal,
  Panel,
  ScrollArea,
  SegmentedControl,
  Slider,
  Tabs,
  Toggle,
  Tooltip,
  VisuallyHidden,
} from './index';

afterEach(() => cleanup());

describe('Icon', () => {
  it('renders a decorative svg by default and a labelled image with title', () => {
    const { container, rerender } = render(<Icon name="play" />);
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(svg?.querySelector('path')).not.toBeNull();

    rerender(<Icon name="settings" title="Settings" />);
    const labelled = container.querySelector('svg');
    expect(labelled?.getAttribute('role')).toBe('img');
    expect(labelled?.getAttribute('aria-label')).toBe('Settings');
    expect(labelled?.querySelector('title')?.textContent).toBe('Settings');
  });
});

describe('Button', () => {
  it('calls onClick on click', () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Continue</Button>);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('renders icons and applies variant classes', () => {
    render(
      <Button variant="primary" leftIcon="play" rightIcon="chevronRight">
        Launch
      </Button>,
    );
    const button = screen.getByRole('button', { name: /Launch/ });
    expect(button.className).toContain('nc-btn--primary');
    expect(button.querySelectorAll('svg').length).toBe(2);
  });

  it('shows a spinner, is disabled and aria-busy while loading', () => {
    render(<Button loading>Working</Button>);
    const button = screen.getByRole('button', { name: /Working/ }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(screen.getByTestId('nc-spinner')).not.toBeNull();
  });

  it('does not call onClick when disabled', () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Locked
      </Button>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Locked' }));
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('IconButton', () => {
  it('uses the required aria-label as its accessible name', () => {
    const onClick = vi.fn();
    render(<IconButton icon="x" aria-label="Close panel" onClick={onClick} />);
    const button = screen.getByRole('button', { name: 'Close panel' });
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(button.querySelector('svg')).not.toBeNull();
  });
});

describe('Panel / Badge / Chip / Divider / VisuallyHidden', () => {
  it('Panel is a labelled region with header content', () => {
    render(
      <Panel title="Systems" eyebrow="Colony" actions={<Badge tone="mint">3</Badge>}>
        <p>Panel body</p>
      </Panel>,
    );
    const region = screen.getByRole('region', { name: 'Systems' });
    expect(region.textContent).toContain('Panel body');
    expect(screen.getByText('Colony')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
  });

  it('Chip renders a span by default and an accessible toggle button with onClick', () => {
    const onClick = vi.fn();
    const { rerender } = render(<Chip tone="mint">Crew 2/4</Chip>);
    expect(screen.queryByRole('button', { name: /Crew/ })).toBeNull();
    expect(screen.getByText('Crew 2/4')).toBeTruthy();

    rerender(
      <Chip tone="cyan" selected onClick={onClick}>
        Filter
      </Chip>,
    );
    const chip = screen.getByRole('button', { name: 'Filter' });
    expect(chip.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(chip);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('Divider and VisuallyHidden render their content', () => {
    const { container } = render(
      <div>
        <VisuallyHidden>Skip to content</VisuallyHidden>
        <Divider />
        <Divider label="Section" />
        <Divider orientation="vertical" />
      </div>,
    );
    expect(screen.getByText('Skip to content')).toBeTruthy();
    expect(screen.getByText('Section')).toBeTruthy();
    expect(container.querySelector('hr.nc-divider')).not.toBeNull();
    expect(container.querySelector('.nc-divider--vertical')).not.toBeNull();
    expect(container.querySelector('.nc-divider--label')).not.toBeNull();
  });
});

describe('Meter', () => {
  it('exposes value/max through the meter role and clamps the fill', () => {
    const { container } = render(<Meter value={15} max={10} label="Power" showValue />);
    const meter = screen.getByRole('meter');
    expect(meter.getAttribute('aria-valuemax')).toBe('10');
    expect(meter.getAttribute('aria-valuenow')).toBe('10');
    const fill = container.querySelector('.nc-meter__fill') as HTMLElement;
    expect(fill.style.width).toBe('100%');
    expect(screen.getByText('15 / 10')).toBeTruthy();
  });
});

describe('Toggle', () => {
  function Harness() {
    const [checked, setChecked] = useState(false);
    return <Toggle checked={checked} onChange={setChecked} label="Auto-save" />;
  }

  it('exposes aria-checked and toggles on click', () => {
    render(<Harness />);
    const sw = screen.getByRole('switch', { name: 'Auto-save' });
    expect(sw.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(sw);
    expect(sw.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(sw);
    expect(sw.getAttribute('aria-checked')).toBe('false');
  });

  it('supports an external aria-label when no visible label exists', () => {
    render(<Toggle checked onChange={() => undefined} aria-label="Power" />);
    expect(screen.getByRole('switch', { name: 'Power' })).toBeTruthy();
  });
});

describe('Slider', () => {
  it('links label to the range input and reports numeric changes', () => {
    const onChange = vi.fn();
    render(<Slider label="Volume" value={30} onChange={onChange} />);
    const input = screen.getByLabelText('Volume') as HTMLInputElement;
    expect(input.getAttribute('type')).toBe('range');
    expect(input.value).toBe('30');
    fireEvent.change(input, { target: { value: '70' } });
    expect(onChange).toHaveBeenCalledWith(70);
  });
});

describe('Tabs', () => {
  const tabs = [
    { id: 'a', label: 'Overview' },
    { id: 'b', label: 'Crew' },
    { id: 'c', label: 'Buildings', disabled: true },
  ];

  it('marks the active tab and moves selection with arrow keys', () => {
    function TabsHarness() {
      const [active, setActive] = useState('a');
      return <Tabs tabs={tabs} activeId={active} onChange={setActive} aria-label="Colony sections" />;
    }
    render(<TabsHarness />);

    const tabA = screen.getByRole('tab', { name: 'Overview' });
    const tabB = screen.getByRole('tab', { name: 'Crew' });
    expect(tabA.getAttribute('aria-selected')).toBe('true');
    expect(tabB.getAttribute('aria-selected')).toBe('false');

    fireEvent.keyDown(tabA, { key: 'ArrowRight' });
    expect(tabB.getAttribute('aria-selected')).toBe('true');
    expect(tabA.getAttribute('aria-selected')).toBe('false');
    expect(document.activeElement).toBe(tabB);

    // Disabled tab C is skipped: from B, right wraps back to A.
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Crew' }), { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Overview' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tab', { name: 'Buildings' }).getAttribute('aria-disabled')).toBe('true');
  });

  it('calls onChange for arrow navigation in a controlled setup', () => {
    const onChange = vi.fn();
    render(<Tabs tabs={tabs} activeId="a" onChange={onChange} aria-label="Colony sections" />);
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Overview' }), { key: 'ArrowRight' });
    expect(onChange).toHaveBeenCalledWith('b');
  });

  it('renders the active panel and links it via aria-controls', () => {
    render(
      <Tabs
        tabs={tabs}
        activeId="b"
        onChange={() => undefined}
        panels={{ a: <p>Overview panel</p>, b: <p>Crew panel</p> }}
      />,
    );
    const panel = screen.getByRole('tabpanel');
    expect(panel.textContent).toContain('Crew panel');
    const tabB = screen.getByRole('tab', { name: 'Crew' });
    expect(tabB.getAttribute('aria-controls')).toBe(panel.id);
    expect(panel.getAttribute('aria-labelledby')).toBe(tabB.id);
  });
});

describe('SegmentedControl', () => {
  it('uses radio semantics and arrow navigation', () => {
    const onChange = vi.fn();
    render(
      <SegmentedControl
        ariaLabel="Map mode"
        value="map"
        onChange={onChange}
        options={[
          { value: 'map', label: 'Map' },
          { value: 'list', label: 'List' },
        ]}
      />,
    );
    const group = screen.getByRole('radiogroup', { name: 'Map mode' });
    expect(group).toBeTruthy();
    const radios = screen.getAllByRole('radio');
    expect(radios[0].getAttribute('aria-checked')).toBe('true');
    fireEvent.keyDown(radios[0], { key: 'ArrowRight' });
    expect(onChange).toHaveBeenCalledWith('list');
  });
});

describe('Modal', () => {
  it('renders a labelled modal and closes on Escape', () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="Pause menu" description="Game paused">
        <p>Modal content</p>
      </Modal>,
    );
    const dialog = screen.getByRole('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-labelledby')).toBeTruthy();
    expect(dialog.getAttribute('aria-describedby')).toBeTruthy();
    expect(screen.getByText('Modal content')).toBeTruthy();

    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes via the close button and backdrop mouse down', () => {
    const onClose = vi.fn();
    const { container } = render(
      <Modal open onClose={onClose} title="Confirm">
        <p>Are you sure?</p>
      </Modal>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));
    expect(onClose).toHaveBeenCalledTimes(1);

    const overlay = container.querySelector('.nc-modal-overlay') as HTMLElement;
    fireEvent.mouseDown(overlay, { target: overlay });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('traps Tab focus inside the dialog and restores focus on unmount', () => {
    const onClose = vi.fn();
    const opener = document.createElement('button');
    opener.textContent = 'Opener';
    document.body.appendChild(opener);
    opener.focus();

    const { unmount } = render(
      <Modal open onClose={onClose} title="Trap">
        <p>Focus trap</p>
        <button type="button">Footer action</button>
      </Modal>,
    );

    const close = screen.getByRole('button', { name: 'Close dialog' });
    const action = screen.getByRole('button', { name: 'Footer action' });
    expect(document.activeElement).toBe(close);

    action.focus();
    fireEvent.keyDown(action, { key: 'Tab' });
    expect(document.activeElement).toBe(close);

    unmount();
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });

  it('renders nothing when closed', () => {
    render(
      <Modal open={false} onClose={() => undefined} title="Hidden">
        <p>Not shown</p>
      </Modal>,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('Tooltip', () => {
  it('wires aria-describedby and exposes the tooltip text', () => {
    render(
      <Tooltip content="Save your colony">
        <Button>Save</Button>
      </Tooltip>,
    );
    const trigger = screen.getByRole('button', { name: 'Save' });
    const bubble = screen.getByRole('tooltip');
    expect(bubble.textContent).toContain('Save your colony');
    expect(trigger.getAttribute('aria-describedby')).toBe(bubble.id);
  });
});

describe('ScrollArea', () => {
  it('renders a focusable scroll region with sizing', () => {
    const { container } = render(
      <ScrollArea maxHeight={200} aria-label="Log entries">
        <p>line</p>
      </ScrollArea>,
    );
    const region = container.querySelector('.nc-scroll') as HTMLElement;
    expect(region.getAttribute('tabindex')).toBe('0');
    expect(region.style.maxHeight).toBe('200px');
    expect(region.getAttribute('aria-label')).toBe('Log entries');
  });
});
