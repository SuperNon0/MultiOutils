import type { ToolModule } from '../../host/types';
import { AudioPanel } from './AudioPanel';

export const audioModule: ToolModule = {
  id: 'audio',
  name: 'audio.title',
  icon: 'signal',
  order: 8,
  activate() {},
  renderPanel: () => <AudioPanel />
};
