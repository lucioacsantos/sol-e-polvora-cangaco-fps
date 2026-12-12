import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.cangaco.solepolvora',
  appName: 'Sol e Polvora',
  webDir: 'dist',
  android: {
    backgroundColor: '#17100a',
    allowMixedContent: true
  }
};

export default config;
