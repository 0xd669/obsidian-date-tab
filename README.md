# DateTab

Obsidian에서 `오늘`을 입력하고 바로 **Tab**을 누르면 오늘의 데일리 노트로 연결됩니다. 링크는 **오늘**로 표시됩니다.

Type `오늘` (Korean for “today”) and press **Tab** to link to today's daily note. DateTab uses the built-in Daily notes plugin's folder and date format, keeps `오늘` as the link text, and leaves note creation to you.

예를 들어 오늘의 노트가 `Calendar/2026-12-27.md`이고, 볼트에 같은 이름의 다른 노트가 없으며 새 링크 형식이 **가능한 경우 가장 짧은 경로**라면 다음과 같이 입력됩니다.

```md
- [[2026-12-27|오늘]] 회의록 정리하기
```

## 사용법

1. **설정 → 코어 플러그인**에서 **데일리 노트**를 켭니다.
2. **설정 → 커뮤니티 플러그인**에서 **DateTab**을 켭니다.
3. 노트 본문에 `오늘`을 입력하고 공백 없이 **Tab**을 누릅니다. 커서는 링크 바로 뒤에 놓이므로 조사를 이어 쓸 수 있습니다.

[데일리 노트](https://obsidian.md/help/plugins/daily-notes)의 폴더와 날짜 형식은 Tab을 누를 때 읽습니다. 예를 들어 폴더가 `Calendar`이고 날짜 형식이 `YYYY/MM/DD[일]`이면 `Calendar/2026/12/27일.md`를 찾습니다.

데일리 노트 폴더를 비워 두면 일반 새 노트의 지정 폴더를 사용합니다. 일반 새 노트 위치가 **현재 파일과 같은 폴더**인 경우에는 코어 플러그인과 마찬가지로 볼트 루트를 사용합니다. 데일리 노트 폴더를 `/`로 지정하면 일반 새 노트 설정과 관계없이 루트를 사용합니다.

- 노트가 있으면 [설정 → 파일 및 링크 → 새 링크 형식](https://obsidian.md/help/settings#New%20link%20format)을 따릅니다. 가장 짧은 경로, 상대 경로, 볼트 내 절대 경로 모두 `|오늘` 별칭을 유지합니다.
- 같은 이름의 노트가 여러 개라면 `[[Calendar/2026-12-27|오늘]]`처럼 폴더를 포함할 수 있습니다. 상대 경로가 루트의 동명 노트를 가리킬 때는 `[[./2026-12-27|오늘]]`처럼 현재 폴더를 명시합니다.
- 데일리 노트가 없으면 지정된 저장 위치를 포함한 링크를 삽입합니다. 다른 노트에 연결되거나 다른 폴더에 생성될 수 있는 경우에는 `[[/2026-12-27|오늘]]`처럼 경로 앞에 `/`를 붙여 볼트 루트를 명시합니다. 루트에 만들 날짜가 `2026.12.27`처럼 점을 포함해도 같은 방식을 씁니다.
- Tab을 눌러도 파일이 생기지는 않습니다. 데일리 노트 템플릿을 적용하려면 Obsidian의 **오늘의 데일리 노트 열기** 명령으로 노트를 만드세요.
- `어제오늘`처럼 단어에 붙어 있거나, 텍스트를 선택했거나, 커서가 여러 개라면 기본 Tab 동작을 유지합니다. 코드, 링크, 태그, 표, YAML 속성에서도 변환을 건너뜁니다.
- 데일리 노트가 꺼져 있거나 경로에 `|` 등 위키 링크의 의미를 바꾸는 문자가 있으면 변환하지 않습니다.
- 모든 처리는 편집기 안에서 이루어집니다. 네트워크 요청이나 사용 기록 수집은 없으며, 별도 계정이나 결제가 필요하지 않습니다.

## 수동 설치

1. [GitHub Releases](https://github.com/0xd669/obsidian-date-tab/releases)에서 같은 버전의 `main.js`와 `manifest.json`을 받습니다.
2. 두 파일을 볼트의 `.obsidian/plugins/date-tab/` 폴더에 넣습니다. 설정 폴더 이름을 변경했다면 `.obsidian` 대신 해당 폴더를 사용합니다.
3. Obsidian에서 커뮤니티 플러그인 목록을 새로 고친 뒤 **DateTab**을 켭니다.

### 빌드 출처 확인

두 파일을 내려받은 폴더에서 GitHub CLI로 DateTab의 릴리즈 워크플로가 만든 파일인지 확인할 수 있습니다.

```sh
gh attestation verify main.js --repo 0xd669/obsidian-date-tab
gh attestation verify manifest.json --repo 0xd669/obsidian-date-tab
```

## 로컬 개발

Bun과 TypeScript를 사용합니다. Bun 1.4.0과 Node.js 22.14.0에서 빌드와 검사를 확인했습니다. 프로젝트 루트에서 다음 명령을 실행합니다.

```sh
bun install --frozen-lockfile
bun run check
```

`bun run check`는 테스트, ESLint, 타입 검사, 프로덕션 빌드를 순서대로 실행합니다. 개발 중에는 `bun run dev`로 변경 사항을 감시하고 `bun run format`으로 소스 코드를 정리할 수 있습니다.

테스트 볼트에는 수동 설치 단계에서 로컬 빌드의 `main.js`와 `manifest.json`을 사용합니다. 코드를 수정한 뒤에는 갱신된 `main.js`를 다시 복사하고 플러그인을 껐다 켭니다.

### 릴리즈

`main`에 반영한 `manifest.json`과 `package.json`의 버전을 맞추고, 최소 지원 버전이 변경되면 `versions.json`을 갱신합니다. 릴리즈 노트를 담은 주석 태그를 버전과 같은 이름으로 푸시하면 [GitHub Actions](.github/workflows/release.yml)가 검사, 빌드, 출처 증명을 마친 뒤 두 파일을 첨부해 릴리즈를 발행합니다. 태그에는 `v`를 붙이지 않습니다.

### 코드 구조

- `src/main.ts`에서 편집기 확장을 등록합니다.
- `src/core/daily-notes.ts`에서 오늘의 파일을 찾고 `metadataCache.fileToLinktext()`로 링크 경로를 구합니다. 데일리 노트 설정을 읽을 때만 Obsidian 내부 API를 사용합니다.
- `src/editor/date-tab.ts`에서 Tab 키와 한글 입력기 조합 중의 Tab을 처리합니다.
- `src/editor/link-today.ts`에서 커서와 문맥을 확인한 뒤 한 번의 편집으로 링크를 삽입합니다.

## 라이선스

[MIT](./LICENSE)
