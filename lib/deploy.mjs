import { createHash } from "node:crypto"


const sha = text => createHash("sha256").update(text).digest("hex")

const same = (old, file) =>
  old.sha256 === sha(file.code) &&
  Boolean(old.is_module) === file.module &&
  (!file.entry || old.is_entry)



export const deploy = async (conf, call, { dry, log }) => {
  const root = `/api/projects/${conf.project}`
  const { project } = await call("GET", root)
  const wide = Math.max(...conf.files.map(f => f.name.length))
  const old = new Map((project.files ?? []).map(f => [f.name, f]))


  for (const file of conf.files) {
    const now = old.get(file.name)
    const say = text => log(`${file.name.padEnd(wide)}  ${text}`)

    if (now && same(now, file)) {
      say("same")
      continue
    }

    if (dry) {
      say(now ? "would be updated" : "would be created")
      continue
    }

    const body = { name: file.name, code: file.code, is_module: file.module }
    if (!file.module && (file.entry || !now)) body.is_entry = file.entry

    await call(now ? "PUT" : "POST", now ? `${root}/files/${now.id}` : `${root}/files`, body)
    say(now ? "updated" : "created")
  }


  const names = new Set(conf.files.map(f => f.name))
  const extra = [...old.keys()].filter(n => !names.has(n))
  if (extra.length) log(`\nonly in Pufus, left as they are: ${extra.join(", ")}`)
}
