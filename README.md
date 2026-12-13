# Textify

Textify는 **Markdown을 본문에서 바로 미리 볼 수 있는 Windows 텍스트 편집기**입니다. 앱을 열면 바로 쓸 수 있고, 메모나 회의록을 일반 `.txt` 파일로 저장할 수 있습니다.

[최신 Windows x64 설치 파일 받기](https://github.com/BE0X01/Textify/releases/latest)

![제목, 체크리스트, 번호 목록과 인용이 본문에 렌더링된 Textify 다크 모드](docs/screenshots/editor-markdown-dark.png)

## 주요 기능

| 기능 | 사용 방법 |
| --- | --- |
| **본문 Markdown 미리보기** | 제목, 강조, 인용, 목록을 작성하는 자리에서 확인할 수 있습니다. 미리보기에서 할 일 체크박스를 직접 눌러 상태를 바꿀 수 있고, 상태표시줄이나 `Ctrl+Shift+M`으로 원문을 표시할 수 있습니다. |
| **탭으로 문서 관리** | 탭 옆 **+**로 바로 쓰기 시작합니다. 실행 중에 외부에서 연 파일도 같은 창의 탭으로 열립니다. |
| **편집·저장** | `Ctrl+S`로 저장, `Ctrl+Shift+S`로 다른 이름으로 저장, `Ctrl+F`로 찾기 및 바꾸기를 사용합니다. 새 문서의 기본 저장 폴더와 날짜를 넣은 파일명 형식도 설정할 수 있습니다. |
| **상태표시줄** | 파일 경로, 글자 수, 총 줄 수, 커서 위치, 확대율, 줄바꿈 형식, 인코딩과 들여쓰기를 확인합니다. 새 문서는 LF로 시작하고, 기존 CRLF 문서는 열었을 때 형식을 유지합니다. 줄바꿈 형식과 들여쓰기는 상태표시줄에서 변경할 수 있습니다. |
| **테마와 글꼴** | **☰ → 보기 → 테마 변경**에서 라이트·다크·시스템 테마를 선택합니다. 환경설정에서 프로그램 글꼴과 본문 글꼴을 따로 고르고, 줄 번호와 Markdown 표시를 각각 켜거나 끌 수 있습니다. |
| **사용자 CSS** | `Ctrl+Shift+E`로 앱 안의 CSS 편집기를 엽니다. 본문 영역의 색상, 글꼴, 줄 간격과 여백을 바꿀 수 있고, 색상 코드 옆의 칩을 누르면 색상 선택기가 열립니다. |
| **종료 동작과 키 입력 소리** | 종료할 때 저장 여부를 묻거나 열린 탭과 미저장 내용을 다음 실행에 복원하도록 설정합니다. 키 입력 소리는 선택 사항이며 볼륨은 0~150%로 조절할 수 있습니다. |

<details>
<summary>같은 문서를 라이트 테마에서 원문으로 보기</summary>

![라이트 테마에서 Markdown 기호가 보이는 같은 작업 메모](docs/screenshots/editor-source-light.png)

</details>

## 환경설정

**☰ → 설정 → 환경 설정** 또는 `Ctrl+,`로 엽니다. 일반 탭에서 키 입력 소리와 종료 동작을 설정하고, 변경 사항은 **저장 및 닫기**로 적용합니다.

![Textify 환경설정 일반 탭의 키 입력 소리, 볼륨 및 종료 동작](docs/screenshots/preferences-general.png)

<details>
<summary>모양 설정과 사용자 CSS 편집기 보기</summary>

![테마, 프로그램·편집기 글꼴, 줄 번호와 Markdown 표시를 선택하는 모양 설정](docs/screenshots/preferences-appearance.png)

![줄바꿈과 색상 칩을 지원하는 사용자 CSS 편집기](docs/screenshots/preferences-custom-css.png)

</details>

## 설치와 업데이트

1. [GitHub Releases](https://github.com/BE0X01/Textify/releases/latest)에서 `Textify-Setup-<버전>.exe`를 받습니다.
2. 설치 파일을 실행합니다. 기본 설치 위치는 `C:\Program Files\Textify`이며 설치 중 변경할 수 있습니다.
3. **☰ → 도움말 → 업데이트 확인**에서 새 버전을 확인하고 설치 파일을 받을 수 있습니다. 업데이트 후에도 `%APPDATA%\Textify`에 저장된 사용자 설정과 CSS는 유지됩니다.

## 개발

Node.js 22 이상과 npm을 사용합니다.

```powershell
npm ci
npm start
npm run package:win
```

## 라이선스

앱 소스는 [MIT 라이선스](LICENSE)로 제공됩니다. 타건음 출처와 라이선스는 [음원 고지](src/typing-sound-NOTICE.txt)에, 외부 라이브러리 고지는 설치 폴더의 `THIRD-PARTY-NOTICES.txt`에 있습니다.
