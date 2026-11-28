import { registerPlugin } from '@capacitor/core'
import type { PluginListenerHandle } from '@capacitor/core'

export type FileResult = { status: 'saved'; bytes: number } | { status: 'canceled' }
export type OpenResult = { status: 'opened'; text: string; bytes: number } | { status: 'canceled' }

export interface ForegroundEvent {
  elapsedMs: number
  picker: boolean
  screenOff: boolean
}

interface DeviceInfo {
  android: string
  api: number
  model: string
  webView: string
  importLimit: number
}

interface Studio5SpikePlugin {
  deviceInfo(): Promise<DeviceInfo>
  openDocument(): Promise<OpenResult>
  saveDocument(options: { text: string }): Promise<FileResult>
  addListener(event: 'foreground', listener: (event: ForegroundEvent) => void): Promise<PluginListenerHandle>
}

export const androidSpike = registerPlugin<Studio5SpikePlugin>('Studio5Spike')
