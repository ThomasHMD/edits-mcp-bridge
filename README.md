**English** | [Français](README.fr.md)

# edits-mcp-bridge

A small Node.js stdio-to-HTTP bridge (an MCP proxy) that lets Claude Code use the local MCP server built into Edits by Instagram, Meta's video editing app for Mac, and fixes the "tools fetch failed" error.

## The problem

The Edits desktop app (version 455 when I tested it) ships a local MCP server (Model Context Protocol, the standard that lets an AI use an app's tools) at `http://127.0.0.1:19501/mcp`. A token protects it, and you turn it on in Settings > Automation > Enable Automation Server.

Plugged straight into Claude Code 2.1.277 (`claude mcp add --transport http …`), it answers `Connected · tools fetch failed`. Edits replies with `resultType: "complete"`, a newer MCP response format, but without the `ttlMs` and `cacheScope` cache fields that Claude Code then requires. So `tools/list` is refused and you see no tool at all.

## What the bridge does

`pont.mjs` ("pont" is French for bridge) is one file, Node only, no dependency. It sits between Claude Code (stdio) and Edits (HTTP) and does two things:

- **It removes `resultType`** from every response, which is enough for Claude Code to accept the tool list.
- **It sends `notifications/tools/list_changed`** after a navigation tool (`newProject`, `openProject`, `closeProject`, `importMcomp`, `duplicateProject`, `duplicateViaMcomp`, `deleteProject`). The tool list follows the screen: 32 tools on the home screen, 274 once a project is open (schema `2026.10.19-1`).

Everything else goes through untouched.

## Requirements

- A Mac with the Edits app installed, signed in to your Instagram account, with the Automation server enabled.
- Node.js 18 or later.
- Claude Code.

## Installation

1. Open Edits, go to Settings > Automation, enable the Automation server and copy the token.
2. Download `pont.mjs` anywhere on your Mac.
3. Register it, passing the token in an environment variable (replace the path and the token):

```bash
claude mcp add --scope user -e EDITS_MCP_TOKEN=your-token edits -- node /path/to/pont.mjs
```

4. Check it: `claude mcp get edits` should say `Connected`. The tools appear in your next session.

If you regenerate the token in Edits, register the bridge again with the new one.

## Configuration

| Variable | Required | Meaning |
|---|---|---|
| `EDITS_MCP_TOKEN` | yes | The token shown in Edits > Settings > Automation. Never written in the code. |
| `EDITS_MCP_URL` | no | The address of the Edits server. Default `http://127.0.0.1:19501/mcp`. |

The bridge reads the environment first. If the token is missing, it also looks for a `.env` file next to `pont.mjs`, then in the current folder (a `.env.example` is provided). A variable that is already set is never overwritten. Keep the `.env` out of version control.

## What it gives you

Once connected, Claude can drive Edits: cut and trim clips, find silences and shot changes, transcribe, add automatic captions, apply filters, transitions and speed curves, place text, build a contact sheet to check the picture, and export. Edits has hundreds of tools, and the list is much longer with a project open than on the home screen.

## Limits I ran into

My verdict after several real reels: **Edits through MCP is good for analysing and roughing out a cut, not for a precise graphic identity.**

What works well:

- finding silences, shot changes and beats;
- transcribing word by word;
- adding automatic captions;
- stripping a rush with many cuts at once;
- making contact sheets;
- reframing automatically to 9:16;
- transitions, filters and speed curves, which look good.

What gets in the way:

- a project that uses an imported font cannot be exported as `.mcomp`;
- a text box cannot mix two fonts, and the highlight pill covers the whole line, not one word;
- `addMusicTrack` answers "added" but places nothing;
- there is no XML exchange with Premiere Pro;
- the sandbox only reads `~/Movies`, so copy your clips there first.

So for a quick reel in Instagram's native styles, or a cut you will finish by hand, Edits is fine. For a precise look and editing rules checked by code, I use something else.

## Troubleshooting

- **`Edits unreachable` on every call**: Edits is closed, or the Automation server is off.
- **`Edits HTTP 401`**: the token is wrong or was regenerated.
- **`EDITS_MCP_TOKEN is not set`**: the variable did not reach the bridge. Pass it with `-e`, or put it in a `.env`.

## Disclaimer

This is an unofficial tool. It is not affiliated with, endorsed by or supported by Meta or Instagram. "Edits" and "Instagram" belong to their owners. I tested it on macOS with the Edits app version 455 and Claude Code 2.1.277 in November 2026; a later update of either may change what it needs.

## License

MIT, see [LICENSE](LICENSE).
