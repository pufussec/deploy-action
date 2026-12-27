# Pufus deploy action

Sends your Lua and Luau scripts to [Pufus](https://pufus.win) when you push. New runs get the new version, and people who are already playing stay connected.

## Setup

You need a Pro or Max plan, because the project API is part of them.

**1.** Create an API key in the Pufus dashboard and save it in your repository as a secret called `PUFUS_API_KEY` (Settings, Secrets and variables, Actions).

**2.** Add a `pufus.json` to the repository:

```json
{
  "project": "a8f9k2m1",
  "main": "main",
  "scripts": {
    "main": "src/main.luau",
    "mm2": "src/games/mm2.luau"
  },
  "modules": {
    "network": "src/lib/network.luau"
  }
}
```

`project` is the code in your loader address. The names on the left are the file names in Pufus, and `main` is the script your loader runs.

**3.** Add `.github/workflows/deploy.yml`:

```yaml
name: deploy

on:
  push:
    branches: [main]

concurrency: pufus

permissions:
  contents: read

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pufussec/deploy-action@v1
        with:
          api-key: ${{ secrets.PUFUS_API_KEY }}
```

That's it. The log shows what happened to each file:

```
network  updated
main     same
mm2      created
```

## Inputs

| Name | Default | |
|---|---|---|
| `api-key` | | Required |
| `config` | `pufus.json` | Path of the settings file |
| `dry-run` | `false` | Shows what would change and sends nothing |

## Good to know

- Files that didn't change are skipped.
- Modules go first and the main script goes last. Files are still sent one at a time, so for a few seconds a new module can run with the old script. If a change breaks both, add the new module under another name.
- Nothing is ever deleted. A file that exists in Pufus and not in `pufus.json` stays there, and the log mentions it.
- When the API asks to wait, the action waits and tries again.
- If one file fails, the action stops there and the job fails. Files already sent stay sent, and Pufus keeps earlier versions if you need to go back.

## Keep the source private

Your readable code is in this repository, so the repository should be private. The [leakcheck action](https://github.com/pufussec/luau-leakcheck) can run before this one and stop a release that contains a webhook or a token.

## Links

[API documentation](https://docs.pufus.win) · [Discord](https://discord.gg/ZnjkvEZH5u)

MIT license.
