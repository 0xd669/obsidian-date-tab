# DateTab

Type a Korean date expression such as `오늘` (today) or `내일` (tomorrow) and press **Tab**. DateTab links to the corresponding daily note and keeps the words you typed as the visible text.

[한국어 사용법](./README.ko.md) · [Add to Obsidian](https://community.obsidian.md/plugins/date-tab)

## Getting started

1. Enable **Daily notes** under **Settings → Core plugins**.
2. Install and enable **DateTab** under **Settings → Community plugins**.
3. Type a date expression, with or without a Korean particle, and press **Tab** before adding a space.

For example, on December 27, 2026, typing `오늘`, pressing **Tab**, then typing `은 회의가 있어요.` produces the following Markdown when the filename is unique and the shortest link format is selected.

```md
[[2026-12-27|오늘]]은 회의가 있어요.
```

The sentence reads “오늘은 회의가 있어요.” You can also type `오늘은` before pressing Tab. Common particles and combinations such as `은`, `부터`, `까지`, `보다`, and `에는` stay outside the link. The cursor lands after the particle so you can keep typing.

## Supported expressions

- Today and future dates — `오늘` (today), `내일` (+1 day), `모레` (+2), `글피` (+3).
- Past dates — `어제` and `어저께` (−1 day), `그제` and `그저께` (−2).
- Weekdays — combine `지지난주`, `지난주`, `저번주`, `이번주`, `다음주`, or `다다음주` with a full weekday name. Spaces are optional and preserved. Weekend phrases such as `이번 주말 토요일` also work.
- Periods — use a positive whole number with `일`, `주`, `주일`, `개월`, `달`, or `년`, followed by `전` (before), `후` or `뒤` (after). Examples include `3일 전`, `2주뒤`, `한 달 후`, and `반년 전`. Month and year shifts use the last day of the target month if the same day does not exist.

Weeks run from Monday to Sunday. `다음 주 금요일` means Friday of next week. `지난 금요일` and `다음 금요일` select the nearest Friday strictly before or after the reference date. A weekday alone does not trigger a link.

For the same day in another week, month, or year, try `지난주 오늘`, `다음 주 오늘`, `지난달 오늘`, `다음 달 오늘`, `작년 오늘`, `재작년 오늘`, `내년 오늘`, or `3년 전 오늘`. The whole expression becomes the alias. For example, `작년 오늘과` on December 20, 2026 links to December 20, 2025 and leaves `과` outside the link.

## Reference date

In a daily note, all expressions use the date of that note. For example, in `Calendar/2026-12-20.md`, `어제` links to December 19 and `오늘` links to the note itself. Other notes use the local date at the time you press Tab.

DateTab recognizes a daily note only if its full path matches the current folder and date format, including an explicit year, month and day. A missing or invalid date, an inconsistent subfolder, or an old naming scheme falls back to the local date.

## How links work

DateTab reads your [Daily notes settings](https://obsidian.md/help/plugins/daily-notes) each time you press Tab. It uses the configured folder and date format, including nested folders. For existing notes, DateTab respects the [new link format](https://obsidian.md/help/settings#New%20link%20format) and checks that the path points to the intended note. It uses the original expression as the wikilink alias.

If the target note doesn't exist, DateTab inserts a link with the intended path. Pressing Tab does not create a file or apply a template. For today's note, use the Daily notes command to create it with your configured template.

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
