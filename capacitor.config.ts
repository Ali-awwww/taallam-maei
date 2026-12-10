import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.taallammaei.app',
  appName: 'تعلّم معي',
  webDir: 'dist',
  backgroundColor: '#FFF6E5',
  server: {
    androidScheme: 'https',
  },
};

export default config;
