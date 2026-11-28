<script lang="ts">
  import { Capacitor } from '@capacitor/core'
  import { onMount } from 'svelte'
  import { formatDinars, formatStudioTime, studioDate } from './domain/studio-time'
  import { androidSpike } from './platform/android-spike'
  import type { ForegroundEvent } from './platform/android-spike'
  import { dictionary, rememberLanguage, storedLanguage } from './spike/language'
  import { probePin } from './spike/pin-probe'
  import { createNativeStorage, createPreviewStorage } from './spike/storage'
  import type { DatabaseReport, SpikeStorage } from './spike/storage'

  const isAndroid = Capacitor.getPlatform() === 'android'
  const sample = { format: 'studio5.spike', message: 'Čačak, Ćuprija, Šabac, Žabalj, Đurđevdan' }

  let language = $state(storedLanguage())
  const copy = $derived(dictionary[language])
  let now = $state(new Date())
  let storage = $state<SpikeStorage>()
  let marker = $state<string | null>(null)
  let databaseReport = $state<DatabaseReport>()
  let pinReport = $state<Awaited<ReturnType<typeof probePin>>>()
  let device = $state<Awaited<ReturnType<typeof androidSpike.deviceInfo>>>()
  let foreground = $state<ForegroundEvent>()
  let file = $state<{
    status: 'opened' | 'saved' | 'canceled'
    bytes?: number
    matches?: boolean
  }>()
  let actionError = $state('')
  let deviceError = $state('')
  let busy = $state(false)

  $effect(() => {
    document.documentElement.lang = language
    rememberLanguage(language)
  })

  function errorText(error: unknown): string {
    return error instanceof Error ? error.message : String(error)
  }

  async function run(action: () => Promise<void>) {
    if (busy) return
    busy = true
    actionError = ''
    try {
      await action()
    } catch (error) {
      actionError = errorText(error)
    } finally {
      busy = false
    }
  }

  onMount(() => {
    const refreshTime = () => { now = new Date() }
    const clock = window.setInterval(refreshTime, 1_000)
    document.addEventListener('visibilitychange', refreshTime)
    const listener = isAndroid
      ? androidSpike.addListener('foreground', (event) => {
          foreground = event
          refreshTime()
        }).catch((error) => { deviceError = errorText(error) })
      : undefined

    if (isAndroid) {
      void androidSpike.deviceInfo().then((info) => {
        device = info
      }).catch((error) => { deviceError = errorText(error) })
    }

    void run(async () => {
      if (isAndroid) {
        const { openAndroidSql } = await import('./platform/android-sql')
        storage = await createNativeStorage(await openAndroidSql('studio5_spike'))
      } else {
        storage = createPreviewStorage()
      }
      marker = await storage.readMarker()
    })

    return () => {
      window.clearInterval(clock)
      document.removeEventListener('visibilitychange', refreshTime)
      void listener?.then((handle) => handle?.remove())
    }
  })

  function saveMarker() {
    if (!storage) return
    const activeStorage = storage
    return run(async () => {
      await activeStorage.saveMarker(new Date().toISOString())
      marker = await activeStorage.readMarker()
    })
  }

  function checkDatabase() {
    const check = storage?.checkDatabase
    if (check) {
      return run(async () => {
        databaseReport = undefined
        databaseReport = await check()
      })
    }
  }

  function checkPin() {
    return run(async () => {
      pinReport = undefined
      pinReport = await probePin()
    })
  }

  function saveFile() {
    return run(async () => {
      file = undefined
      file = await androidSpike.saveDocument({ text: JSON.stringify(sample, null, 2) + '\n' })
    })
  }

  function openFile() {
    return run(async () => {
      file = undefined
      const result = await androidSpike.openDocument()
      if (result.status === 'canceled') {
        file = result
        return
      }

      let matches = false
      try {
        const data = JSON.parse(result.text)
        matches = data?.format === sample.format && data?.message === sample.message
      } catch {
        // A successfully opened document may contain a different format.
      }
      file = { status: 'opened', bytes: result.bytes, matches }
    })
  }

  function label(passed: boolean) {
    return passed ? copy.pass : copy.fail
  }
</script>

<main>
  <header class="page-header">
    <div>
      <p class="brand">Studio5</p>
      <h1>{copy.heading}</h1>
      <p class="mode">{isAndroid ? copy.native : copy.preview}</p>
    </div>
    <label class="language">
      {copy.language}
      <select bind:value={language}>
        <option value="sr-Latn" lang="sr-Latn">Srpski</option>
        <option value="en" lang="en">English</option>
      </select>
    </label>
  </header>

  <section class="overview" aria-label={copy.studioTime}>
    <div>
      <h2>{copy.studioTime}</h2>
      <p><time datetime={now.toISOString()}>{formatStudioTime(now, copy.locale)}</time></p>
      <p class="detail">{studioDate(now)} · Europe/Belgrade</p>
    </div>
    <div>
      <h2>{copy.amount}</h2>
      <p>{formatDinars(12_500, copy.locale)}</p>
    </div>
  </section>

  <div class="checks">
    <section>
      <h2>{copy.storage}</h2>
      <dl>
        <div>
          <dt>{copy.marker}</dt>
          <dd>
            {#if marker}<time datetime={marker}>{formatStudioTime(new Date(marker), copy.locale)}</time>
            {:else}{copy.noMarker}{/if}
          </dd>
        </div>
      </dl>
      <div class="actions">
        <button onclick={saveMarker} disabled={busy || !storage}>{copy.saveMarker}</button>
        {#if isAndroid}
          <button onclick={checkDatabase} disabled={busy || !storage}>{copy.checkDatabase}</button>
        {/if}
      </div>
      {#if databaseReport}
        <dl aria-live="polite">
          <div><dt>{copy.foreignKeys}</dt><dd>{label(databaseReport.foreignKeys)}</dd></div>
          <div><dt>{copy.rejectedReference}</dt><dd>{label(databaseReport.rejectedInvalidReference)}</dd></div>
          <div><dt>{copy.rollback}</dt><dd>{label(databaseReport.rolledBack)}</dd></div>
        </dl>
      {/if}
    </section>

    <section>
      <h2>{copy.pin}</h2>
      <div class="actions">
        <button onclick={checkPin} disabled={busy}>{copy.checkPin}</button>
      </div>
      {#if pinReport}
        <dl aria-live="polite">
          <div><dt>{copy.derivation}</dt><dd>{pinReport.milliseconds} ms</dd></div>
          <div><dt>{copy.verification}</dt><dd>{label(pinReport.verified)}</dd></div>
        </dl>
      {/if}
    </section>

    {#if isAndroid}
      <section>
        <h2>{copy.documents}</h2>
        <div class="actions">
          <button onclick={saveFile} disabled={busy}>{copy.save}</button>
          <button onclick={openFile} disabled={busy}>{copy.open}</button>
        </div>
        {#if file}
          <div aria-live="polite">
            {#if file.status === 'canceled'}
              <p>{copy.canceled}</p>
            {:else}
              <p>{copy[file.status]} · {file.bytes} {copy.bytes}</p>
              {#if file.matches !== undefined}
                <p>{copy.sampleMatches} · {label(file.matches)}</p>
              {/if}
            {/if}
          </div>
        {/if}
      </section>

      <section>
        <h2>{copy.device}</h2>
        {#if device}
          <p>{device.model} · Android {device.android} (API {device.api})</p>
          <p>WebView {device.webView}</p>
          <p>{copy.importLimit} · {device.importLimit / (1024 * 1024)} MiB</p>
        {/if}
        {#if foreground}
          <dl aria-live="polite">
            <div><dt>{copy.elapsed}</dt><dd>{foreground.elapsedMs} ms</dd></div>
          </dl>
          {#if foreground.picker}<p>{copy.picker}</p>{/if}
          {#if foreground.screenOff}<p>{copy.screenOff}</p>{/if}
        {:else}
          <p>{copy.noReturn}</p>
        {/if}
        {#if deviceError}<p class="error" role="alert">{copy.error} {deviceError}</p>{/if}
      </section>
    {/if}
  </div>

  <p class="feedback" role="status">{busy ? copy.working : ''}</p>
  {#if actionError}<p class="error" role="alert">{copy.error} {actionError}</p>{/if}
</main>
