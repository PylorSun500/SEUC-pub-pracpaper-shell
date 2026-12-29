import { registerPlugin } from '@capacitor/core'

export type AppUpdatePlugin = {
  installApk(options: { url: string }): Promise<void>
}

export const AppUpdate = registerPlugin<AppUpdatePlugin>('AppUpdate')
