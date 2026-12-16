import type { ReactNode } from 'react';
import { defaultZoneStyle, type SavedStyle, type ZoneStyle } from '../../../../common/desktop';
import { Aide, ui } from '../../encre/ui';
import { Icon } from '../../host/Icon';
import { RegLigne, RegSwitch } from '../../host/reglages';
import { useI18n } from '../../i18n';
import { EncreColorPicker } from './EncreColorPicker';

type ColorField = 'bg' | 'titleColor' | 'iconTint';

/** Éditeur commun aux zones, utilisant la palette native Encre. */
function ColorPick({ value, fallbackLabel, onChange, onPick, label }: {
  value: string | null;
  fallbackLabel: string;
  onChange(v: string | null): void;
  onPick(): void;
  label: string;
}): ReactNode {
  return <EncreColorPicker value={value} label={label} onChange={onChange} onPick={onPick} onReset={() => onChange(null)} resetLabel={fallbackLabel} />;
}

/** Nombre au curseur, avec la valeur aussi saisissable au clavier (h1). */
function Slider({ id, value, min, max, step, unit, onChange }: { id: string; value: number; min: number; max: number; step: number; unit: string; onChange(v: number): void }): ReactNode {
  return (
    <span className="bs-slider">
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <label className="champ bs-num">
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => {
            const n = Number(e.target.value);
            if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n)));
          }}
        />
        <span className="muted petit">{unit}</span>
      </label>
    </span>
  );
}

/**
 * Apparence d'une zone ou des zones par défaut.
 * `value` = ce qui est choisi, `full` = le rendu effectif (défauts compris).
 */
export function StyleEditor({
  idPrefix,
  full,
  saved,
  onChange,
  onPick,
  onReset,
  onSaveStyle
}: {
  idPrefix: string;
  full: ZoneStyle & { opacity: number };
  saved: SavedStyle[];
  onChange(patch: Partial<ZoneStyle>): void;
  onPick(field: ColorField): void;
  onReset(): void;
  onSaveStyle(): void;
}): ReactNode {
  const { t } = useI18n();
  return (
    <div className="bs">
      <RegLigne titre={t('desktop.style.themeMode')} aide={<Aide titre={t('desktop.style.themeMode')} texte={t('desktop.style.themeMode.help')} />}>
        <div className="seg">{(['inherit', 'dark', 'light'] as const).map((theme) =>
          <button key={theme} className={full.theme === theme ? 'on' : ''} onClick={() => onChange({ theme })}>{t('desktop.style.themeMode.' + theme)}</button>)}</div>
      </RegLigne>
      <RegSwitch titre={t('desktop.style.border')} aide={<Aide titre={t('desktop.style.border')} texte={t('desktop.style.border.help')} />} checked={full.border} onChange={(border) => onChange({ border })} />
      <RegLigne titre={t('desktop.style.bg')} aide={<Aide titre={t('desktop.style.bg')} texte={t('desktop.style.bg.help')} />} sous={t('desktop.style.bgSub')}>
        <ColorPick label={t('desktop.style.bg')} value={full.bg} fallbackLabel={t('desktop.style.theme')} onChange={(bg) => onChange({ bg })} onPick={() => onPick('bg')} />
      </RegLigne>
      <RegLigne titre={t('desktop.set.opacity')} aide={<Aide titre={t('desktop.set.opacity')} texte={t('desktop.set.opacity.help')} />} htmlFor={`${idPrefix}-op`}>
        <Slider id={`${idPrefix}-op`} value={full.opacity} min={0} max={100} step={1} unit="%" onChange={(opacity) => onChange({ opacity })} />
      </RegLigne>
      <RegSwitch titre={t('desktop.style.invisible')} aide={<Aide titre={t('desktop.style.invisible')} texte={t('desktop.style.invisible.help')} />} sous={t('desktop.style.invisibleSub')} checked={full.invisible} onChange={(invisible) => onChange({ invisible })} />
      <RegLigne titre={t('desktop.style.radius')} aide={<Aide titre={t('desktop.style.radius')} texte={t('desktop.style.radius.help')} />} htmlFor={`${idPrefix}-r`}>
        <Slider id={`${idPrefix}-r`} value={full.radius} min={0} max={24} step={1} unit="px" onChange={(radius) => onChange({ radius })} />
      </RegLigne>
      <RegLigne titre={t('desktop.style.titleBar')} aide={<Aide titre={t('desktop.style.titleBar')} texte={t('desktop.style.titleBar.help')} />}>
        <div className="seg">
          {(['visible', 'hover', 'hidden'] as const).map((v) => (
            <button key={v} className={full.titleBar === v ? 'on' : ''} onClick={() => onChange({ titleBar: v })}>
              {t(`desktop.style.titleBar.${v}`)}
            </button>
          ))}
        </div>
      </RegLigne>
      {full.titleBar === 'hidden' && <p className="muted petit bs-note">{t('desktop.style.altMove')}</p>}
      <RegLigne titre={t('desktop.style.titleLook')} aide={<Aide titre={t('desktop.style.titleLook')} texte={t('desktop.style.titleLook.help')} />}>
        <div className="seg">
          {(['flat', 'bold'] as const).map((v) => (
            <button key={v} className={full.titleLook === v ? 'on' : ''} onClick={() => onChange({ titleLook: v })}>
              {t(`desktop.style.titleLook.${v}`)}
            </button>
          ))}
        </div>
      </RegLigne>
      <RegLigne titre={t('desktop.style.titleFont')} aide={<Aide titre={t('desktop.style.titleFont')} texte={t('desktop.style.titleFont.help')} />} htmlFor={`${idPrefix}-f`}>
        <select id={`${idPrefix}-f`} className="select mo-compact" style={{ width: 140 }} value={full.titleFont} onChange={(e) => onChange({ titleFont: e.target.value as ZoneStyle['titleFont'] })}>
          {(['ui', 'mono', 'serif'] as const).map((v) => (
            <option key={v} value={v}>
              {t(`desktop.style.font.${v}`)}
            </option>
          ))}
        </select>
      </RegLigne>
      <RegLigne titre={t('desktop.style.titleSize')} aide={<Aide titre={t('desktop.style.titleSize')} texte={t('desktop.style.titleSize.help')} />} htmlFor={`${idPrefix}-ts`}>
        <Slider id={`${idPrefix}-ts`} value={full.titleSize} min={10} max={22} step={0.5} unit="px" onChange={(titleSize) => onChange({ titleSize })} />
      </RegLigne>
      <RegLigne titre={t('desktop.style.titleColor')} aide={<Aide titre={t('desktop.style.titleColor')} texte={t('desktop.style.titleColor.help')} />}>
        <ColorPick
          label={t('desktop.style.titleColor')}
          value={full.titleColor}
          fallbackLabel={t('desktop.style.theme')}
          onChange={(titleColor) => onChange({ titleColor })}
          onPick={() => onPick('titleColor')}
        />
      </RegLigne>
      <RegLigne titre={t('desktop.style.iconTint')} aide={<Aide titre={t('desktop.style.iconTint')} texte={t('desktop.style.iconTint.help')} />} sous={t('desktop.style.iconTintSub')}>
        <ColorPick
          label={t('desktop.style.iconTint')}
          value={full.iconTint}
          fallbackLabel={t('desktop.style.none')}
          onChange={(iconTint) => onChange({ iconTint })}
          onPick={() => onPick('iconTint')}
        />
      </RegLigne>
      <RegSwitch titre={t('desktop.style.iconFrame')} aide={<Aide titre={t('desktop.style.iconFrame')} texte={t('desktop.style.iconFrame.help')} />} checked={full.iconFrame} onChange={(iconFrame) => onChange({ iconFrame })} />
      <RegSwitch titre={t('desktop.style.iconFade')} aide={<Aide titre={t('desktop.style.iconFade')} texte={t('desktop.style.iconFade.help')} />} sous={t('desktop.style.iconFadeSub')} checked={full.iconFade} onChange={(iconFade) => onChange({ iconFade })} />
      <RegSwitch titre={t('desktop.style.stripe')} aide={<Aide titre={t('desktop.style.stripe')} texte={t('desktop.style.stripe.help')} />} sous={t('desktop.style.stripeSub')} checked={full.stripe} onChange={(stripe) => onChange({ stripe })} />
      <div className="bs-act">
        <button className="btn sm" onClick={() => onChange({ ...defaultZoneStyle(), opacity: 90 })}>
          <Icon name="palette" size={16} />{t('desktop.style.original')}
        </button>
        {saved.length > 0 && (
          <select
            className="select mo-compact"
            aria-label={t('desktop.style.apply')}
            value=""
            onChange={(e) => {
              const s = saved.find((o) => o.id === e.target.value);
              if (s) onChange(s.style);
            }}
          >
            <option value="">{t('desktop.style.apply')}</option>
            {saved.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        )}
        <button className="btn sm" onClick={onSaveStyle}>
          <Icon name="bookmark" size={16} />
          {t('desktop.style.save')}
        </button>
        <button
          className="btn sm gh"
          onClick={async () => {
            if (await ui.confirmer(t('desktop.style.resetConfirm'), { ok: t('desktop.style.reset') })) onReset();
          }}
        >
          <Icon name="undo" size={16} />
          {t('desktop.style.reset')}
        </button>
      </div>
    </div>
  );
}
