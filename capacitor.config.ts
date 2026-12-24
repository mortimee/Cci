import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.clearline.app',
  appName: 'Clearline',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  }
};

export default config;
