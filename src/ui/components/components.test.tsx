import { useState } from 'react';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Settings } from 'lucide-react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { AlertDialog, AlertDialogContent, AlertDialogTrigger } from './AlertDialog';
import { Button } from './Button';
import { CategoryTag } from './Category';
import { Dialog, DialogContent, DialogTrigger } from './Dialog';
import { IconButton } from './IconButton';
import { RadioGroup } from './RadioGroup';
import { Select } from './Select';
import { Sheet, SheetContent, SheetTrigger } from './Sheet';
import { Switch } from './Switch';
import { ToastProvider } from './Toast';
import { useToast } from './toastContext';

beforeAll(() => {
  // jsdom lacks a few layout APIs that Radix calls.
  Element.prototype.scrollIntoView ??= function scrollIntoView() {};
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.releasePointerCapture ??= function releasePointerCapture() {};
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

describe('Button', () => {
  it('is a non-submitting button that activates with Enter and Space', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Button variant="primary" onClick={onClick}>
        Start
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Start' });
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveAttribute('data-variant', 'primary');
    await user.tab();
    expect(button).toHaveFocus();
    await user.keyboard('{Enter}');
    await user.keyboard(' ');
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('defaults to the secondary style', () => {
    render(<Button>Swap</Button>);
    expect(screen.getByRole('button', { name: 'Swap' })).toHaveAttribute('data-variant', 'secondary');
  });
});

describe('IconButton', () => {
  it('uses the label as its accessible name and hides the icon', () => {
    render(<IconButton label="Settings" icon={Settings} />);
    const button = screen.getByRole('button', { name: 'Settings' });
    expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(button.className).toContain('size-(--size-target)');
  });

  it('requires a label at the type level', () => {
    // @ts-expect-error label is required
    const element = <IconButton icon={Settings} />;
    expect(element).toBeTruthy();
  });
});

describe('CategoryTag', () => {
  it('names the category in text, not only by color', () => {
    render(
      <>
        <CategoryTag category="nutrition" label="Nutrition" />
        <CategoryTag category="recovery" label="Recovery" />
      </>,
    );
    expect(screen.getByText('Nutrition')).toBeVisible();
    expect(screen.getByText('Recovery')).toBeVisible();
    for (const svg of document.querySelectorAll('svg')) expect(svg).toHaveAttribute('aria-hidden', 'true');
  });
});

describe('Dialog', () => {
  function Example() {
    return (
      <Dialog>
        <DialogTrigger asChild>
          <Button>Open details</Button>
        </DialogTrigger>
        <DialogContent title="About this plan" description="Why it was suggested." closeLabel="Close">
          <Button>Inner action</Button>
        </DialogContent>
      </Dialog>
    );
  }

  it('opens from the keyboard, traps focus, closes with Escape and restores focus', async () => {
    const user = userEvent.setup();
    render(<Example />);
    const trigger = screen.getByRole('button', { name: 'Open details' });
    await user.tab();
    expect(trigger).toHaveFocus();
    await user.keyboard('{Enter}');

    const dialog = await screen.findByRole('dialog', { name: 'About this plan' });
    expect(dialog).toHaveAccessibleDescription('Why it was suggested.');
    expect(dialog).toContainElement(document.activeElement as HTMLElement);

    // Focus stays inside while tabbing.
    for (let i = 0; i < 4; i++) {
      await user.tab();
      expect(dialog).toContainElement(document.activeElement as HTMLElement);
    }
    expect(within(dialog).getByRole('button', { name: 'Close' })).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('closes with its labelled close button', async () => {
    const user = userEvent.setup();
    render(<Example />);
    await user.click(screen.getByRole('button', { name: 'Open details' }));
    await user.click(await screen.findByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('Sheet', () => {
  it('is a named modal dialog with focus inside', async () => {
    const user = userEvent.setup();
    render(
      <Sheet>
        <SheetTrigger asChild>
          <Button>Install</Button>
        </SheetTrigger>
        <SheetContent title="Add to home screen" closeLabel="Close">
          <p>Tap Share.</p>
        </SheetContent>
      </Sheet>,
    );
    await user.click(screen.getByRole('button', { name: 'Install' }));
    const sheet = await screen.findByRole('dialog', { name: 'Add to home screen' });
    expect(sheet).toContainElement(document.activeElement as HTMLElement);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Install' })).toHaveFocus();
  });
});

describe('AlertDialog', () => {
  function Example({ onAction }: { onAction: () => void }) {
    return (
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button>Delete all data</Button>
        </AlertDialogTrigger>
        <AlertDialogContent
          title="Delete all data?"
          description="This cannot be undone."
          cancelLabel="Cancel"
          actionLabel="Delete"
          destructive
          onAction={onAction}
        />
      </AlertDialog>
    );
  }

  it('starts on Cancel, and Escape cancels without acting', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(<Example onAction={onAction} />);
    await user.click(screen.getByRole('button', { name: 'Delete all data' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete all data?' });
    expect(dialog).toHaveAccessibleDescription('This cannot be undone.');
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(onAction).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Delete all data' })).toHaveFocus();
  });

  it('runs the action from the keyboard', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(<Example onAction={onAction} />);
    await user.click(screen.getByRole('button', { name: 'Delete all data' }));
    await screen.findByRole('alertdialog');
    await user.tab();
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onAction).toHaveBeenCalledOnce();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
});

describe('Switch', () => {
  it('is named by its label, described, and toggles with Space', async () => {
    const user = userEvent.setup();
    function Example() {
      const [on, setOn] = useState(false);
      return <Switch label="Reminders" description="A daily nudge." checked={on} onCheckedChange={setOn} />;
    }
    render(<Example />);
    const toggle = screen.getByRole('switch', { name: 'Reminders' });
    expect(toggle).toHaveAccessibleDescription('A daily nudge.');
    expect(toggle).not.toBeChecked();
    await user.tab();
    expect(toggle).toHaveFocus();
    await user.keyboard(' ');
    expect(toggle).toBeChecked();
    await user.click(screen.getByText('Reminders'));
    expect(toggle).not.toBeChecked();
  });
});

describe('RadioGroup', () => {
  it('is a named group whose options are selected with arrow keys', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    function Example() {
      const [value, setValue] = useState<'system' | 'dark' | 'light'>('system');
      return (
        <RadioGroup
          label="Theme"
          value={value}
          onValueChange={(next) => {
            setValue(next);
            onValueChange(next);
          }}
          options={[
            { value: 'system', label: 'System' },
            { value: 'dark', label: 'Dark' },
            { value: 'light', label: 'Light' },
          ]}
        />
      );
    }
    render(<Example />);
    expect(screen.getByRole('radiogroup', { name: 'Theme' })).toBeInTheDocument();
    const system = screen.getByRole('radio', { name: 'System' });
    expect(system).toBeChecked();
    await user.tab();
    expect(system).toHaveFocus();
    // Hold the key: Radix moves focus on the next tick and selects only while an arrow key is down.
    await user.keyboard('{ArrowDown>}');
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked());
    await user.keyboard('{/ArrowDown}');
    expect(screen.getByRole('radio', { name: 'Dark' })).toHaveFocus();
    expect(onValueChange).toHaveBeenLastCalledWith('dark');
  });
});

describe('Select', () => {
  it('is named by its label and chosen with the keyboard', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    function Example() {
      const [value, setValue] = useState<'metric' | 'imperial'>('metric');
      return (
        <Select
          label="Units"
          value={value}
          onValueChange={(next) => {
            setValue(next);
            onValueChange(next);
          }}
          options={[
            { value: 'metric', label: 'Metric' },
            { value: 'imperial', label: 'Imperial' },
          ]}
        />
      );
    }
    render(<Example />);
    const trigger = screen.getByRole('combobox', { name: /Units/ });
    expect(trigger).toHaveTextContent('Metric');
    await user.tab();
    expect(trigger).toHaveFocus();
    await user.keyboard('{Enter}');
    const listbox = await screen.findByRole('listbox');
    expect(within(listbox).getByRole('option', { name: 'Metric' })).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{ArrowDown}{Enter}');
    expect(onValueChange).toHaveBeenLastCalledWith('imperial');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(trigger).toHaveTextContent('Imperial');
  });
});

describe('Toast', () => {
  it('shows a message with a named close button and dismisses it', async () => {
    const user = userEvent.setup();
    function Trigger() {
      const toast = useToast();
      return <Button onClick={() => toast.show({ title: 'Update available' })}>Notify</Button>;
    }
    render(
      <ToastProvider announceLabel="Notification" regionLabel="Notifications ({hotkey})" closeLabel="Dismiss">
        <Trigger />
      </ToastProvider>,
    );
    await user.click(screen.getByRole('button', { name: 'Notify' }));
    expect(await screen.findByText('Update available')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /Notifications/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Dismiss' }));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 450));
    });
    expect(screen.queryByText('Update available')).not.toBeInTheDocument();
  });

  it('throws a clear error outside the provider', () => {
    function Orphan() {
      useToast();
      return null;
    }
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Orphan />)).toThrow(/ToastProvider/);
  });
});
