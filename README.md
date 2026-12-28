# DateTab

Type `오늘` (Korean for “today”) in an Obsidian note and press **Tab**. DateTab turns the word into a link to today's daily note and keeps `오늘` as the visible text.

[한국어 사용법](./README.ko.md) · [Add to Obsidian](https://community.obsidian.md/plugins/date-tab)

## Getting started

1. Enable **Daily notes** under **Settings → Core plugins**.
2. Install and enable **DateTab** under **Settings → Community plugins**.
3. Type `오늘` and press **Tab** before adding a space. Keep typing after the link.

For example, on December 27, 2026, typing `오늘`, pressing **Tab**, then typing `은 회의가 있어요.` produces the following Markdown when the filename is unique and the shortest link format is selected.

```md
[[2026-12-27|오늘]]은 회의가 있어요.
```

The sentence reads “오늘은 회의가 있어요.” The link takes you to the daily note, and the particle `은` stays outside the link.

## How links work

DateTab reads your [Daily notes settings](https://obsidian.md/help/plugins/daily-notes) each time you press Tab. It uses the configured folder and date format, including nested folders. For existing notes, DateTab respects the [new link format](https://obsidian.md/help/settings#New%20link%20format) and checks that the path points to the intended note. It always uses a wikilink with the alias `오늘`.

If today's note doesn't exist, DateTab inserts a link with the intended path. Pressing Tab does not create a file. To apply your daily template, run **Daily notes: Open today's daily note**.

DateTab leaves Tab alone in code, existing links, tags, tables, and note properties. It also skips selections, multiple cursors, and words such as `어제오늘`. The shortcut works in Live Preview and Source mode and requires a Tab key.

## Privacy

DateTab works locally. It makes no network requests, collects no usage data, and requires no account or payment.

## Manual installation

Download `main.js` and `manifest.json` from the same [GitHub release](https://github.com/0xd669/obsidian-date-tab/releases). Put both files in your vault's `.obsidian/plugins/date-tab/` folder, using your custom configuration directory if applicable. Reload the community plugins list and enable DateTab.

To verify the downloaded files with the GitHub CLI, run these commands in the download folder.

```sh
gh attestation verify main.js --repo 0xd669/obsidian-date-tab
gh attestation verify manifest.json --repo 0xd669/obsidian-date-tab
```

## Development

With Bun and Node.js installed, run these commands from the project root.

```sh
bun install --frozen-lockfile
bun run check
```

The check runs tests, linting, type checking, and the production build. For development, `bun run dev` watches for changes. Copy the built files to a test vault and reload the plugin. Access to the internal Daily notes settings is isolated in `src/core/daily-notes.ts`.

To release a version, push an annotated tag matching the version in both `package.json` and `manifest.json` on `main`. Omit the leading `v`. The [release workflow](.github/workflows/release.yml) runs the checks, attests both files, and publishes them with the tag's release notes.

## License

[MIT](./LICENSE)
