# Morning Economy | 자동화 배포 패키지

한국어 경제 뉴스 RSS를 수집하고 OpenAI API로 분석한 뒤, GitHub Pages에 매일 자동 배포하는 정적 웹사이트입니다.

## 동작 방식
1. GitHub Actions가 매일 오전 7시(Asia/Seoul)에 실행됩니다.
2. Node.js가 공개 RSS에서 국내·글로벌·금융·산업 뉴스를 수집하고 중복을 제거합니다.
3. OpenAI Responses API가 제공된 기사만 근거로 핵심 뉴스 5개와 시장 영향 요약을 생성합니다.
4. `data/latest.json`과 `data/archive/YYYY-MM-DD.json`에 저장합니다.
5. GitHub Pages가 사이트를 게시합니다.

## 배포 방법 (GitHub Pages)
1. GitHub에서 새 저장소(repository)를 만듭니다. 예: `morning-economy`
2. 이 폴더 안의 파일 전체를 저장소 기본 브랜치(보통 `main`)에 업로드합니다.
3. 저장소의 **Settings → Secrets and variables → Actions → New repository secret**에서 다음 Secret을 추가합니다.
   - Name: `OPENAI_API_KEY`
   - Value: 본인의 OpenAI API 키
4. (선택) **Settings → Secrets and variables → Actions → Variables**에서 `OPENAI_MODEL` 변수를 추가해 API 프로젝트에서 사용할 수 있는 모델명을 지정합니다. 생략 시 `gpt-6.3-astra`가 사용됩니다. 모델 접근 권한이 없으면 사용 가능한 모델명으로 바꾸세요.
5. **Settings → Pages → Build and deployment → Source**를 `GitHub Actions`로 설정합니다.
6. **Actions → Daily Economic Briefing → Run workflow**를 눌러 첫 브리핑 생성 및 배포를 실행합니다.
7. 작업이 성공하면 Actions의 `Deploy website` 단계에서 Pages 주소를 확인합니다. 보통 `https://<username>.github.io/<repository>/` 형식입니다.

## 매일 자동 실행
워크플로는 매일 오전 7시 한국 시간에 실행되도록 설정되어 있습니다. GitHub의 스케줄 작업은 시스템 부하에 따라 지연될 수 있습니다. 저장소 기본 브랜치에 workflow 파일이 있어야 합니다.

## 로컬 실행
Node.js 22 이상 권장:
```bash
npm install
# macOS/Linux
export OPENAI_API_KEY="your_api_key"
# Windows PowerShell
$env:OPENAI_API_KEY="your_api_key"
npm run brief
```
생성된 결과는 `data/latest.json`과 `data/archive/`에 저장됩니다. 정적 사이트는 로컬 웹서버로 열어야 fetch가 동작합니다.

## 보안
- OpenAI API 키를 HTML, JS, Git 저장소, 공개 파일에 넣지 마세요.
- API 키는 GitHub Actions Secret에만 저장합니다.
- API 사용량에 따라 별도 비용이 발생할 수 있습니다. OpenAI API 결제/사용 한도를 확인하세요.
- 공개 RSS의 제공 범위, 품질, 이용 조건은 각 제공처 정책에 따릅니다.
- 뉴스 요약은 참고용입니다. 원문에서 사실관계와 맥락을 확인하세요. AI가 잘못 요약할 수 있습니다.

## 구성
- `index.html` : 웹페이지 구조
- `public/styles.css` : 반응형 디자인
- `public/app.js` : JSON 로딩 및 화면 렌더링
- `scripts/generate-brief.js` : RSS 수집 + AI 요약
- `.github/workflows/daily-briefing.yml` : 매일 실행 및 GitHub Pages 배포
- `data/latest.json` : 최신 브리핑
- `data/archive/` : 날짜별 기록

## 사용자 정의
RSS 출처는 `scripts/generate-brief.js`의 `FEEDS` 배열에서 수정할 수 있습니다. 사이트의 업데이트 시간은 GitHub Actions 스케줄 설정에서 변경하세요.
