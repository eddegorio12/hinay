/**
 * TEMPORARY component gallery: exercises every design-system piece so end-to-end
 * tests (tests/e2e/design-*.spec.ts) have something to measure. The app shell
 * replaces it as the root screen; keep it reachable for development if useful.
 * Strings are deliberately not translated here.
 */
import { useState, type ReactNode } from 'react';
import { Bell, Plus, Settings } from 'lucide-react';
import { ACCENTS, type Accent, type ThemePreference, type UnitSystem } from '@/lib/preferences';
import { cn } from '../cn';
import { AlertDialog, AlertDialogContent, AlertDialogTrigger } from '../components/AlertDialog';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { CategoryTag } from '../components/Category';
import { CATEGORY_BORDER, type Category } from '../components/categories';
import { Dialog, DialogContent, DialogTrigger } from '../components/Dialog';
import { IconButton } from '../components/IconButton';
import { RadioGroup } from '../components/RadioGroup';
import { Select } from '../components/Select';
import { Sheet, SheetClose, SheetContent, SheetTrigger } from '../components/Sheet';
import { Switch } from '../components/Switch';
import { ToastProvider } from '../components/Toast';
import { useToast } from '../components/toastContext';
import { MotionProvider, SectionTransition } from '../motion';
import { readThemeMirror } from '../theme/theme';
import { useApplyTheme } from '../theme/useApplyTheme';

const THEME_OPTIONS = [
  { value: 'system', label: 'System', description: 'Follow the device setting' },
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
] as const satisfies readonly { value: ThemePreference; label: string; description?: string }[];

const ACCENT_LABELS: Record<Accent, string> = {
  lime: 'Electric lime',
  mint: 'Mint',
  apricot: 'Apricot',
  lavender: 'Lavender',
};

const SECTIONS = [
  { key: 'today', title: 'Today', body: 'Your plan for today appears here.' },
  { key: 'plan', title: 'Plan', body: 'Your weekly plan appears here.' },
  { key: 'progress', title: 'Progress', body: 'Your progress appears here.' },
] as const;

const ITEMS: { category: Category; tag: string; title: string }[] = [
  { category: 'nutrition', tag: 'Nutrition', title: 'Chicken adobo with brown rice' },
  { category: 'recovery', tag: 'Recovery', title: 'Ten-minute evening stretch' },
  { category: 'secondary', tag: 'Habit', title: 'Drink a glass of water' },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex min-w-0 flex-col gap-4">
      <h2 className="text-2xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

function GalleryContent() {
  const [theme, setTheme] = useState<ThemePreference>(() => readThemeMirror().theme ?? 'system');
  const [accent, setAccent] = useState<Accent>(() => readThemeMirror().accent ?? 'lime');
  const [units, setUnits] = useState<UnitSystem>('metric');
  const [reminders, setReminders] = useState(true);
  const [sectionIndex, setSectionIndex] = useState(0);
  const [lastAction, setLastAction] = useState('');
  const resolved = useApplyTheme(theme, accent);
  const toast = useToast();
  const section = SECTIONS[sectionIndex] ?? SECTIONS[0];

  return (
    <main className="mx-auto flex w-full max-w-(--container-2xl) min-w-0 flex-col gap-8 px-4 py-6">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-3xl font-extrabold">Forma</h1>
          <p className="text-text-muted">Design system gallery</p>
        </div>
        <IconButton label="Settings" icon={Settings} variant="secondary" />
      </header>

      <Section title="Theme">
        <Card className="flex flex-col gap-6">
          <RadioGroup
            label="Theme"
            name="theme"
            value={theme}
            onValueChange={setTheme}
            options={THEME_OPTIONS}
          />
          <RadioGroup
            label="Accent color"
            name="accent"
            value={accent}
            onValueChange={setAccent}
            options={ACCENTS.map((value) => ({ value, label: ACCENT_LABELS[value] }))}
          />
          <p className="text-sm text-text-muted" data-testid="resolved-theme">
            Showing the {resolved} theme.
          </p>
        </Card>
      </Section>

      <Section title="Actions">
        <Card className="flex flex-col gap-4">
          <p>Only one primary action per screen. Text sample: Señor Niño saved ₱1,250 — ñ Ñ ā ē ī ō ū.</p>
          <div className="flex flex-wrap gap-3">
            <Button variant="primary" onClick={() => setLastAction('Start today’s plan')}>
              Start today’s plan
            </Button>
            <Button onClick={() => setLastAction('Swap workout')}>Swap workout</Button>
            <Button variant="tertiary" onClick={() => setLastAction('Why this?')}>
              Why this?
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <IconButton label="Add meal" icon={Plus} variant="secondary" />
            <IconButton label="Reminders" icon={Bell} />
          </div>
          <p role="status" className="text-sm text-text-muted">
            {lastAction ? `Last action: ${lastAction}` : ''}
          </p>
        </Card>
      </Section>

      <Section title="Categories">
        <ul className="grid gap-3 sm:grid-cols-2">
          {ITEMS.map((item) => (
            <Card
              as="li"
              key={item.title}
              className={cn('flex flex-col gap-2', CATEGORY_BORDER[item.category])}
            >
              <CategoryTag category={item.category} label={item.tag} />
              <span className="font-medium">{item.title}</span>
            </Card>
          ))}
        </ul>
      </Section>

      <Section title="Settings controls">
        <Card className="flex flex-col gap-6">
          <Switch
            label="Workout reminders"
            description="A gentle nudge at your usual time."
            checked={reminders}
            onCheckedChange={setReminders}
          />
          <Select
            label="Units"
            value={units}
            onValueChange={setUnits}
            options={[
              { value: 'metric', label: 'Metric (kg, cm)' },
              { value: 'imperial', label: 'Imperial (lb, in)' },
            ]}
          />
        </Card>
      </Section>

      <Section title="Overlays">
        <Card className="flex flex-wrap gap-3">
          <Dialog>
            <DialogTrigger asChild>
              <Button>Open dialog</Button>
            </DialogTrigger>
            <DialogContent title="About this plan" description="Why Forma suggests it." closeLabel="Close">
              <p>Plans adapt to your goals, schedule and budget.</p>
            </DialogContent>
          </Dialog>

          <Sheet>
            <SheetTrigger asChild>
              <Button>Open sheet</Button>
            </SheetTrigger>
            <SheetContent title="Add to home screen" closeLabel="Close">
              <p>Tap Share, then Add to Home Screen.</p>
              <SheetClose asChild>
                <Button block>Done</Button>
              </SheetClose>
            </SheetContent>
          </Sheet>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button>Delete all data</Button>
            </AlertDialogTrigger>
            <AlertDialogContent
              title="Delete all data?"
              description="This removes everything stored on this device. It cannot be undone."
              cancelLabel="Cancel"
              actionLabel="Delete"
              destructive
              onAction={() => setLastAction('Delete')}
            />
          </AlertDialog>

          <Button
            onClick={() =>
              toast.show({
                title: 'Update available',
                action: { label: 'Update now', altText: 'Update from settings', onAction: () => {} },
              })
            }
          >
            Show toast
          </Button>
        </Card>
      </Section>

      <Section title="Motion">
        <Card className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-3">
            <Button
              onClick={() => setSectionIndex((index) => (index + SECTIONS.length - 1) % SECTIONS.length)}
            >
              Previous section
            </Button>
            <Button onClick={() => setSectionIndex((index) => (index + 1) % SECTIONS.length)}>
              Next section
            </Button>
          </div>
          <div className="min-h-24 overflow-hidden" data-testid="section-host">
            <SectionTransition sectionKey={section.key}>
              <h3 className="text-xl font-bold">{section.title}</h3>
              <p className="text-text-muted">{section.body}</p>
            </SectionTransition>
          </div>
        </Card>
      </Section>
    </main>
  );
}

export function Gallery() {
  return (
    <MotionProvider>
      <ToastProvider announceLabel="Notification" regionLabel="Notifications ({hotkey})" closeLabel="Dismiss">
        <GalleryContent />
      </ToastProvider>
    </MotionProvider>
  );
}
