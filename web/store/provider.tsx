'use client';

import { Provider } from 'react-redux';
import { store } from './index';
import { SettingsInitializer } from '@/components/settings/SettingsInitializer';
import { ComfortableTextSync } from '@/components/settings/ComfortableTextSync';

// SettingsInitializer can restore a saved mute before the Settings page
// hydrates. Match the server's defaults for hydration, then use live values.
const serverState = store.getState();

export default function StoreProvider({ children }: { children: React.ReactNode }) {
  return (
    <Provider store={store} serverState={serverState}>
      <SettingsInitializer />
      <ComfortableTextSync />
      {children}
    </Provider>
  );
}
