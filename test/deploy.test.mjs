import { after, test } from "node:test"
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { createHash } from "node:crypto"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { load } from "../lib/config.mjs"
import { client } from "../lib/api.mjs"
import { deploy } from "../lib/deploy.mjs"


const dir = mkdtempSync(join(tmpdir(), "pufus-"))
const sha = t => createHash("sha256").update(t).digest("hex")
const file = (name, text) => {
  writeFileSync(join(dir, name), text)
  return join(dir, name)
}


const conf = data => load(file("pufus.json", JSON.stringify(data)))

const base = {
  project: "a8f9k2m1",
  main: "main",
  scripts: { main: file("main.luau", "print(1)\r\n"), extra: file("extra.luau", "print(2)") },
  modules: { net: file("net.luau", "return {}") }
}


const fake = (files, before = () => null) => {
  const seen = []

  const server = createServer(async (req, res) => {
    let body = ""
    for await (const part of req) body += part
    seen.push({ method: req.method, url: req.url, auth: req.headers.authorization, body: body && JSON.parse(body) })

    const early = before(seen.length)
    const [code, data] = early ?? [200, { ok: true, project: { files } }]
    res.writeHead(code, { "Content-Type": "application/json" }).end(JSON.stringify(data))
  })

  return new Promise(done => server.listen(0, "127.0.0.1", () => {
    after(() => server.close())
    done({ seen, base: `http://127.0.0.1:${server.address().port}` })
  }))
}


after(() => rmSync(dir, { recursive: true }))



test("creates, updates and skips, with main last", async () => {
  const srv = await fake([
    { id: "file_1", name: "main", is_entry: true, is_module: false, sha256: "old" },
    { id: "file_2", name: "net", is_entry: false, is_module: true, sha256: sha("return {}") },
    { id: "file_3", name: "older", is_entry: false, is_module: false, sha256: "x" }
  ])
  const out = []

  await deploy(conf(base), client("k", srv), { dry: false, log: l => out.push(l) })

  assert.deepEqual(srv.seen.map(s => `${s.method} ${s.url}`), [
    "GET /api/projects/a8f9k2m1",
    "POST /api/projects/a8f9k2m1/files",
    "PUT /api/projects/a8f9k2m1/files/file_1"
  ])
  assert.deepEqual(srv.seen[1].body, { name: "extra", code: "print(2)", is_module: false, is_entry: false })
  assert.deepEqual(srv.seen[2].body, { name: "main", code: "print(1)\n", is_module: false, is_entry: true })
  assert.equal(srv.seen[0].auth, "Bearer k")
  assert.match(out.join("\n"), /net\s+same[\s\S]+extra\s+created[\s\S]+main\s+updated[\s\S]+older/)
})


test("a dry run only reads", async () => {
  const srv = await fake([])
  await deploy(conf(base), client("k", srv), { dry: true, log: () => {} })
  assert.deepEqual(srv.seen.map(s => s.method), ["GET"])
})


test("waits when the limit is reached", async () => {
  const srv = await fake([], n => (n === 1 ? [429, { ok: false, msg: "slow down", retry_after: 7 }] : null))
  const waits = []

  await client("k", { ...srv, pause: async s => waits.push(s) })("GET", "/x")
  assert.deepEqual(waits, [7])
})


test("shows the message of the API", async () => {
  const srv = await fake([], () => [403, { ok: false, msg: "Read-only access." }])
  await assert.rejects(client("k", srv)("GET", "/x"), /403: Read-only access/)
})


test("explains a wrong config", () => {
  assert.throws(() => conf({ ...base, project: "abc" }), /8 character/)
  assert.throws(() => conf({ ...base, main: "nope" }), /main must be/)
  assert.throws(() => conf({ ...base, scripts: { main: "missing.luau" } }), /could not be read/)
  assert.throws(() => conf({ ...base, modules: { main: base.modules.net } }), /both/)
  assert.throws(() => load(file("bad.json", "{")), /not valid JSON/)
})
