const sr = {
  heading: 'Provera platforme',
  language: 'Jezik',
  preview: 'Pregled u pregledaču. Primeri se vraćaju pri ponovnom učitavanju.',
  native: 'Android provera. Koristi samo probne podatke.',
  locale: 'sr-Latn-RS',
  studioTime: 'Vreme u studiju',
  amount: 'Primer iznosa',
  storage: 'Baza podataka',
  marker: 'Probni zapis',
  noMarker: 'Još nema zapisa',
  saveMarker: 'Sačuvaj zapis',
  checkDatabase: 'Proveri SQLite',
  foreignKeys: 'Strani ključevi su uključeni',
  rejectedReference: 'Nepostojeća referenca je odbijena',
  rollback: 'Dva upisa su poništena',
  pass: 'U redu',
  fail: 'Neuspešno',
  pin: 'Provera PIN-a',
  checkPin: 'Izmeri PBKDF2',
  derivation: 'Prvo izvođenje ključa',
  verification: 'Ispravan i pogrešan PIN daju očekivane rezultate',
  documents: 'Android dokumenti',
  open: 'Otvori probni JSON',
  save: 'Sačuvaj probni JSON',
  opened: 'Otvoreno',
  saved: 'Sačuvano',
  canceled: 'Izbor dokumenta je otkazan.',
  sampleMatches: 'Probni JSON i dijakritici se podudaraju',
  bytes: 'bajtova',
  device: 'Uređaj i povratak u aplikaciju',
  importLimit: 'Probno ograničenje uvoza',
  noReturn: 'Po povratku u aplikaciju ovde će se prikazati vreme provedeno u pozadini.',
  elapsed: 'Vreme u pozadini',
  picker: 'Birač dokumenata je bio otvoren',
  screenOff: 'Zabeleženo je isključivanje ekrana',
  working: 'Provera je u toku…',
  error: 'Radnja nije uspela.',
}

const en: typeof sr = {
  heading: 'Platform check',
  language: 'Language',
  preview: 'Browser preview. Sample data resets on reload.',
  native: 'Android check. Uses synthetic records only.',
  locale: 'en-GB',
  studioTime: 'Studio time',
  amount: 'Sample amount',
  storage: 'Database',
  marker: 'Test record',
  noMarker: 'No record yet',
  saveMarker: 'Save test record',
  checkDatabase: 'Check SQLite',
  foreignKeys: 'Foreign keys enabled',
  rejectedReference: 'Missing reference rejected',
  rollback: 'Two writes rolled back',
  pass: 'Passed',
  fail: 'Failed',
  pin: 'PIN check',
  checkPin: 'Measure PBKDF2',
  derivation: 'First key derivation',
  verification: 'Correct and incorrect PINs give expected results',
  documents: 'Android documents',
  open: 'Open sample JSON',
  save: 'Save sample JSON',
  opened: 'Opened',
  saved: 'Saved',
  canceled: 'Document picker canceled.',
  sampleMatches: 'Sample JSON and diacritics match',
  bytes: 'bytes',
  device: 'Device and app resume',
  importLimit: 'Candidate import limit',
  noReturn: 'Background time appears here after you return to the app.',
  elapsed: 'Time in background',
  picker: 'Document picker was open',
  screenOff: 'Screen-off event observed',
  working: 'Check in progress…',
  error: 'The operation failed.',
}

export const dictionary = { 'sr-Latn': sr, en }
export type Language = keyof typeof dictionary

export function storedLanguage(): Language {
  try {
    if (localStorage.getItem('studio5.language') === 'en') return 'en'
  } catch {
    // Some preview environments disable storage.
  }
  return 'sr-Latn'
}

export function rememberLanguage(language: Language): void {
  try {
    localStorage.setItem('studio5.language', language)
  } catch {
    // The selected language still works for the current session.
  }
}
