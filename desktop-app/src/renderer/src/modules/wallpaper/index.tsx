import type { ReactNode } from 'react';
import type { ToolModule } from '../../host/types';
import { FondsPanel } from './FondsPanel';

/** Module « Fonds d'écran » : fonds animés faits de couleurs, derrière les
 *  icônes du bureau, un par écran. Les fenêtres vivent côté main. */
export const wallpaperModule: ToolModule = {
  id: 'wallpaper',
  name: 'fonds.title',
  icon: 'image',
  order: 7.5,

  activate(): void {
    // Rien côté renderer : les fenêtres des écrans sont gérées par le main.
  },

  renderPanel(): ReactNode {
    return <FondsPanel />;
  }
};
