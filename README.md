# frontend

JevE 서비스의 프론트엔드 레포지토리입니다.

## 협업 규칙

- 이슈, 브랜치, PR, 커밋 규칙은 [CLAUDE.md](CLAUDE.md)에 있어요.
- PR 리뷰 코멘트에 `@claude`를 남기면 Claude가 코드 리뷰를 달아줘요.

## 시작하기

Node 22.22 이상(권장 24, `.nvmrc`), pnpm이 필요합니다. 설치는 npm 말고 pnpm으로 해주세요.

```bash
pnpm install
pnpm dev
```

## 로그인 (로컬)

로그인하려면 [jeve-server](https://github.com/JevExplore/jeve-server)가 `localhost:8080`에 떠 있어야 합니다. `pnpm dev`에서 `/api` 요청은 Vite proxy가 서버로 넘겨요 (`VITE_API_PROXY_TARGET`로 주소 변경. dev 서버에 붙이려면 `https://p2-3.skala-ai.com`, 교육장 IP에서만 됨). 서버 API는 `/api/v1`이고 응답은 `{isSuccess, code, message, result}` 형식이라 `src/api/response.ts`로 `result`만 꺼내 써요.

- 테스트 계정 (서버 local 프로필): `user` / `admin`, 비밀번호 둘 다 `jeve1234!`
- USER는 `/search`, ADMIN은 `/admin`으로 이동
- access token은 메모리에만 있고 storage에 저장하지 않아요. 새로고침하면 HttpOnly `refresh_token` 쿠키로 `/api/v1/auth/refresh`를 불러 다시 받아요 (`src/api/session.ts`)
- '로그인 상태 유지'를 체크하면 브라우저를 닫았다 열어도 복구하고, 안 하면 탭을 닫으면 복구하지 않아요. storage에는 복구 표시(`jeve.session`)만 남아요
- 토큰을 실어 보낸 요청이 401을 받으면 refresh를 한 번 시도하고 원래 요청을 다시 보내요(동시에 여러 개 와도 refresh는 1번). refresh도 실패하면 로그아웃돼요. 로그인 실패 401은 기존 로그인을 건드리지 않아요
- 로그인 안 했으면 `/search`, `/admin` 주소로 들어와도 `/login`으로 보내고, 로그인하면 원래 가려던 곳으로 돌아가요. USER가 `/admin`, ADMIN이 `/search`에 들어오면 자기 첫 화면으로 보내요 (`src/router/guards.tsx`). 화면만 막는 거고 실제 권한은 서버가 API마다 봐요
- 왼쪽 아래 프로필을 누르면 설정(준비 중), 로그아웃 메뉴가 열려요

## 스크립트

- `pnpm dev`: 개발 서버
- `pnpm build`: 빌드
- `pnpm lint`: ESLint 검사
- `pnpm format`: Prettier 적용
- `pnpm typecheck`: 타입 검사

## 폴더 구조

```
src/
├─ pages/      라우트별 화면
├─ features/   기능별 코드
├─ common/     공용 컴포넌트, 훅, 스토어, 유틸
├─ api/        API 호출
├─ layouts/    레이아웃
├─ router/     라우트
├─ styles/     전역 스타일
├─ mocks/      목데이터
└─ assets/     이미지, 아이콘
```

## 디자인 시스템

- 색 · 글자 · 모서리 토큰은 `src/styles/globals.css`에 있습니다 (Figma 변수와 같은 이름).
- 공용 컴포넌트는 `src/common/components`에 있습니다.
- `pnpm dev` 실행 후 `/design-system`에서 전체 목록을 볼 수 있습니다.
