# Textify

Textify는 Markdown을 본문에서 미리 볼 수 있는 Windows 텍스트 편집기입니다.

- 탭으로 문서를 관리하고 새 탭에서 바로 작성할 수 있습니다.
- 설정에서 글꼴, 테마, 줄 번호, 종료 시 세션 복원 여부를 변경할 수 있습니다.
- `Ctrl+Shift+E`로 본문 편집 영역의 사용자 CSS를 편집할 수 있습니다.

## 다운로드와 업데이트

[GitHub Releases](https://github.com/BE0X01/Textify/releases/latest)에서 Windows x64 설치 파일을 받으세요. 설치 프로그램의 기본 경로는 `C:\Program Files\Textify`이며 설치 중 경로를 변경할 수 있습니다.

앱의 **도움말 → 업데이트 확인**에서 최신 버전을 확인할 수 있습니다. 새 버전이 있으면 하단 상태표시줄과 도움말 메뉴에서 공식 설치 파일을 받을 수 있습니다.

## 개발

Node.js 22 이상과 npm을 사용합니다.

```powershell
npm ci
npm start
npm run package:win
```

## 라이선스

앱 소스는 [MIT 라이선스](LICENSE)로 제공됩니다. 배포본에 포함된 외부 라이브러리의 고지 문서는 설치 폴더와 `resources` 아래에서 확인할 수 있습니다.
