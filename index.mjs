import { load } from "./lib/config.mjs"
import { client } from "./lib/api.mjs"
import { deploy } from "./lib/deploy.mjs"


const get = name => (process.env[`INPUT_${name.toUpperCase()}`] ?? "").trim()


try {
  const key = get("api-key")
  if (!key) throw new Error("api-key is empty. Check that the PUFUS_API_KEY secret exists in this repository.")

  console.log(`::add-mask::${key}`)

  const conf = load(get("config") || "pufus.json")
  const dry = get("dry-run") === "true"

  await deploy(conf, client(key), { dry, log: console.log })
} catch (err) {
  console.log(`::error::${String(err.message).replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A")}`)
  process.exitCode = 1
}
