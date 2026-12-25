/** Conversions (« 12 pouces en cm », « 30 $ en € ») et minuteurs / rappels. */
import { durationText, readReminder, type Reminder, type ReminderDraft } from '../../../../common/reminders';
import type { LauncherAction, LauncherOutcome } from '../../../../common/launcher';
import type { Reminders } from '../../../reminders';
import { fuzzyMatch } from '../core/matcher';
import type { Provider, ProviderItem, ProviderQuery } from '../core/engine';
import { convertCurrency, readConversion, type Rates } from '../core/units';
import type { LauncherEnv } from './env';

export function createUnitsProvider(env: LauncherEnv, rates: () => Promise<Rates | null>): Provider {
  const day = (iso: string): string =>
    new Date(`${iso}T12:00:00`).toLocaleDateString(env.lang() === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long' });
  const item = (title: string, subtitle: string, number: string): ProviderItem => ({
    title,
    subtitle,
    icon: { kind: 'sprite', name: 'cote' },
    score: 320,
    noRecord: true,
    recordKey: 'units',
    data: { number, text: title }
  });
  return {
    id: 'units',
    global: true,
    async query({ parsed }: ProviderQuery): Promise<ProviderItem[]> {
      const comma = env.lang() !== 'en';
      const c = readConversion(parsed.search, comma);
      if (!c) return [];
      if (c.kind === 'unit') return [item(c.text, env.t('launcher.units.sub', { from: c.from }), c.number)];
      const table = await rates();
      if (!table) {
        return [{ title: env.t('launcher.units.offline'), subtitle: env.t('launcher.units.offlineSub'), icon: { kind: 'sprite', name: 'alert' }, score: 320, noRecord: true, recordKey: 'units' }];
      }
      const r = convertCurrency(c, table, comma);
      return r ? [item(r.text, env.t('launcher.units.rateSub', { from: r.from, date: day(table.date) }), r.number)] : [];
    },
    execute(it): LauncherOutcome {
      const d = it.data as { number: string } | undefined;
      if (!d) return { kind: 'keep' };
      env.copyText(d.number);
      return { kind: 'hide' };
    },
    actions(it): LauncherAction[] {
      return it.data
        ? [
            { id: 'copy', title: env.t('launcher.units.copyNumber'), icon: 'copy', hint: 'Entrée' },
            { id: 'full', title: env.t('launcher.units.copyFull'), icon: 'copy' }
          ]
        : [];
    },
    runAction(it, actionId): LauncherOutcome {
      const d = it.data as { number: string; text: string };
      env.copyText(actionId === 'full' ? d.text : d.number);
      return { kind: 'hide' };
    }
  };
}

type Target = { draft: ReminderDraft } | { running: Reminder };

export function createRemindersProvider(env: LauncherEnv, source: () => Reminders | null): Provider {
  const when = (at: number): string => {
    const locale = env.lang() === 'en' ? 'en-GB' : 'fr-FR';
    const d = new Date(at);
    const time = d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
    const days = Math.round((new Date(at).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86_400_000);
    if (days <= 0) return env.t('launcher.reminders.today', { time });
    if (days === 1) return env.t('launcher.reminders.tomorrow', { time });
    return env.t('launcher.reminders.day', { day: d.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' }), time });
  };
  const running = (r: Reminder, score: number): ProviderItem => ({
    title: r.label || env.t(r.durationMs ? 'launcher.reminders.timer' : 'launcher.reminders.reminder'),
    subtitle: r.durationMs
      ? env.t('launcher.reminders.runningTimer', { time: durationText(r.durationMs), when: when(r.at) })
      : env.t('launcher.reminders.runningReminder', { when: when(r.at) }),
    icon: { kind: 'sprite', name: r.durationMs ? 'hourglass' : 'bell' },
    score,
    noRecord: true,
    recordKey: `running:${r.id}`,
    until: r.at,
    confirm: env.t('launcher.reminders.stopConfirm'),
    data: { running: r } satisfies Target
  });

  return {
    id: 'reminders',
    global: true,
    onEmpty: true,
    query({ parsed, byKeyword }: ProviderQuery): ProviderItem[] {
      const list = source()?.list() ?? [];
      const search = parsed.search;
      // barre vide (ou mot-clé seul) : ce qui est en cours, avant l'historique
      if (!search) return list.map((r, i) => running(r, 400 - i));
      const now = Date.now();
      const created = readReminder(search, now).map((r, i): ProviderItem => {
        const { sure, ...draft } = r;
        const what = draft.label ? `« ${draft.label} »` : '';
        return {
          title: draft.durationMs
            ? env.t('launcher.reminders.newTimer', { time: durationText(draft.durationMs), what }).trim()
            : env.t('launcher.reminders.newReminder', { when: when(draft.at), what }).trim(),
          subtitle: env.t(draft.durationMs ? 'launcher.reminders.newTimerSub' : 'launcher.reminders.newReminderSub', { when: when(draft.at) }),
          icon: { kind: 'sprite', name: draft.durationMs ? 'hourglass' : 'bell' },
          score: (sure || byKeyword ? 310 : 120) - i,
          noRecord: true,
          recordKey: `new:${draft.durationMs ? 'timer' : 'reminder'}`,
          data: { draft } satisfies Target
        };
      });
      const words = env.t('launcher.reminders.words');
      const all = words.split(' ').some((w) => search.length >= 4 && w.startsWith(search.toLowerCase()));
      const matching = list
        .filter((r) => all || (r.label && fuzzyMatch(search, r.label).success))
        .map((r, i) => running(r, 250 - i));
      return [...created, ...matching];
    },
    execute(it): LauncherOutcome {
      const target = it.data as Target;
      if ('running' in target) {
        source()?.remove(target.running.id);
        return { kind: 'query', text: '' };
      }
      const added = source()?.add(readAgain(target.draft));
      if (!added) return { kind: 'error', message: env.t('launcher.reminders.full') };
      env.notify(
        added.label || env.t('launcher.reminders.timer'),
        env.t(added.durationMs ? 'launcher.reminders.started' : 'launcher.reminders.planned', { when: when(added.at) })
      );
      return { kind: 'hide' };
    },
    actions(it): LauncherAction[] {
      const target = it.data as Target;
      return 'running' in target ? [{ id: 'stop', title: env.t('launcher.reminders.stop'), icon: 'trash', danger: true }] : [];
    },
    runAction(it, actionId): LauncherOutcome {
      const target = it.data as Target;
      if (actionId === 'stop' && 'running' in target) source()?.remove(target.running.id);
      return { kind: 'query', text: '' };
    }
  };
}

/** Le minuteur part au moment où on valide, pas quand le texte a été tapé. */
const readAgain = (draft: ReminderDraft): ReminderDraft =>
  draft.durationMs ? { ...draft, at: Date.now() + draft.durationMs } : draft;
