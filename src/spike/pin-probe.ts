const iterations = 310_000

async function derive(pin: string, salt: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(pin),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, key, 256)
  return new Uint8Array(bits)
}

export async function probePin(): Promise<{ milliseconds: number; verified: boolean }> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const start = performance.now()
  const verifier = await derive('1234', salt)
  const milliseconds = Math.round(performance.now() - start)
  const repeated = await derive('1234', salt)
  const wrong = await derive('4321', salt)

  return {
    milliseconds,
    verified: verifier.every((byte, index) => byte === repeated[index]) &&
      verifier.some((byte, index) => byte !== wrong[index]),
  }
}
