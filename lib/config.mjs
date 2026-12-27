import { readFileSync } from "node:fs"


const limit = 7 * 1024 * 1024


const read = path => {
  try {
    return readFileSync(path, "utf8")
  } catch {
    throw new Error(`${path} could not be read`)
  }
}



export const load = path => {
  let conf
  try {
    conf = JSON.parse(read(path))
  } catch (err) {
    throw err instanceof SyntaxError ? new Error(`${path} is not valid JSON: ${err.message}`) : err
  }

  const { project, main, scripts = {}, modules = {} } = conf ?? {}

  if (!/^[a-z0-9]{8}$/i.test(project ?? "")) throw new Error("project must be the 8 character code of your loader address")
  if (!Object.hasOwn(scripts, main ?? "")) throw new Error("main must be the name of one of the scripts")


  const item = (name, file, module) => {
    if (!/^[\w][\w .-]{0,63}$/.test(name)) throw new Error(`"${name}" is not a valid file name`)
    if (typeof file !== "string") throw new Error(`${name} needs the path of a file`)

    const code = read(file).replace(/^\uFEFF/, "").replace(/\r\n/g, "\n")

    if (!code.trim()) throw new Error(`${file} is empty`)
    if (Buffer.byteLength(code) > limit) throw new Error(`${file} is larger than 7 MB`)

    return { name, code, module, entry: !module && name === main }
  }


  const files = [
    ...Object.entries(modules).map(([n, f]) => item(n, f, true)),
    ...Object.entries(scripts).map(([n, f]) => item(n, f, false))
  ]

  const twice = Object.keys(modules).find(n => Object.hasOwn(scripts, n))
  if (twice) throw new Error(`${twice} is both a script and a module`)

  return { project, files: files.sort((a, b) => a.entry - b.entry) }
}
