import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.studio5.app.ts',
  appName: 'Studio5',
  webDir: 'dist',
  android: {
    // Keep in sync with the provisional Vite build target.
    minWebViewVersion: 107,
  },
}

export default config
