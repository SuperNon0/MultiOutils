import { useState, type ReactNode } from 'react';
import type { AudioGroup } from '@multioutils/shared';
import { Icon } from '../../host/Icon';
import { RegLigne, RegSec } from '../../host/reglages';
import { useI18n } from '../../i18n';
import { useAudio, type SendAudio } from './AudioPanel';

function GroupRow({ group, send }: { group: AudioGroup; send: SendAudio }): ReactNode {
  const { t } = useI18n();
  const [draft, setDraft] = useState(group.name);
  const [confirm, setConfirm] = useState(false);
  const save = (): void => {
    const next = draft.trim();
    if (!next) return setDraft(group.name);
    if (next !== group.name) void send({ action: 'group-rename', target: group.id, name: next });
  };
  return (
    <RegLigne titre={<input className="input sm" maxLength={60} value={draft} aria-label={t('audio.groupName')}
      onChange={(event) => setDraft(event.target.value)} onBlur={save}
      onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }} />}>
      {confirm ? (
        <span className="ligne">
          <button type="button" className="btn sm dn" onClick={() => void send({ action: 'group-remove', target: group.id })}>
            {t('audio.groupRemoveConfirm')}
          </button>
          <button type="button" className="btn sm gh" onClick={() => setConfirm(false)}>{t('common.cancel')}</button>
        </span>
      ) : (
        <button type="button" className="btn sm gh ico" aria-label={t('audio.groupRemove') + ' · ' + group.name} onClick={() => setConfirm(true)}>
          <Icon name="trash" size={15} />
        </button>
      )}
    </RegLigne>
  );
}

/** Réglages du module Son : les groupes du mixeur (renommer, supprimer, ajouter). */
export function AudioSettings(): ReactNode {
  const { t } = useI18n();
  const { state, send } = useAudio();
  const [name, setName] = useState('');
  if (!state) return null;
  return (
    <RegSec>
      <RegLigne titre={t('audio.groupsTitle')} sous={t('audio.groupsHint')} />
      {state.groups.map((group) => <GroupRow key={group.id} group={group} send={send} />)}
      <form className="reg-l" onSubmit={(event) => {
        event.preventDefault();
        if (!name.trim()) return;
        void send({ action: 'group-add', name });
        setName('');
      }}>
        <input className="input sm" maxLength={60} value={name} onChange={(event) => setName(event.target.value)}
          aria-label={t('audio.groupName')} placeholder={t('audio.groupName')} />
        <button type="submit" className="btn sm" disabled={!name.trim()}><Icon name="plus" size={15} />{t('audio.newGroup')}</button>
      </form>
    </RegSec>
  );
}
