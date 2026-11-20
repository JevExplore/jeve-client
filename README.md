# frontend

JevE 서비스의 프론트엔드 레포지토리입니다.

## 협업 규칙

- Issue/PR 템플릿을 사용해 작성해주세요.
- PR 리뷰 코멘트에 `@claude`를 남기면 Claude가 코드 리뷰를 달아줘요.

## 시작하기

Node 22.22 이상, pnpm이 필요합니다.

```bash
pnpm install
pnpm dev
```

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
