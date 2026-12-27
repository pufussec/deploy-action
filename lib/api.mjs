const wait = secs => new Promise(done => setTimeout(done, secs * 1000))


export const client = (key, { base = "https://api.pufus.win", pause = wait } = {}) => async (method, path, body) => {
  for (let tries = 0; ; tries++) {
    const res = await fetch(base + path, {
      method,
      redirect: "error",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(60000)
    }).catch(err => {
      throw new Error(`could not reach Pufus: ${err.cause?.message ?? err.message}`)
    })

    const data = await res.json().catch(() => ({}))
    if (res.ok && data.ok) return data

    const secs = Number(data.retry_after ?? res.headers.get("retry-after")) || 10
    if (res.status === 429 && tries < 3 && secs <= 120) {
      await pause(secs)
      continue
    }

    throw new Error(`Pufus answered ${res.status}: ${data.msg ?? "no message"}`)
  }
}
