<h1 align="center">jeve-client</h1>

<p align="center">
  <a href="https://github.com/JevExplore/jeve-client/actions/workflows/ci.yml"><img src="https://github.com/JevExplore/jeve-client/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI" height="20"></a>
  <a href="https://github.com/JevExplore/jeve-client/actions/workflows/deploy.yml"><img src="https://github.com/JevExplore/jeve-client/actions/workflows/deploy.yml/badge.svg?branch=main" alt="Deploy" height="20"></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React%2019-61DAFB?style=flat&amp;logoColor=black&amp;logo=react" alt="React 19" height="20">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat&amp;logoColor=white&amp;logo=typescript" alt="TypeScript" height="20">
  <img src="https://img.shields.io/badge/Vite-646CFF?style=flat&amp;logoColor=white&amp;logo=vite" alt="Vite" height="20">
  <img src="https://img.shields.io/badge/TanStack%20Query-FF4154?style=flat&amp;logoColor=white&amp;logo=reactquery" alt="TanStack Query" height="20">
  <br>
  <img src="https://img.shields.io/badge/Zustand-443E38?style=flat&amp;logoColor=white" alt="Zustand" height="20">
  <img src="https://img.shields.io/badge/Cytoscape.js-F7DF1E?style=flat&amp;logoColor=black" alt="Cytoscape.js" height="20">
  <img src="https://img.shields.io/badge/three.js-000000?style=flat&amp;logoColor=white&amp;logo=threedotjs" alt="three.js" height="20">
  <img src="https://img.shields.io/badge/Tailwind%20CSS-06B6D4?style=flat&amp;logoColor=white&amp;logo=tailwindcss" alt="Tailwind CSS" height="20">
  <img src="https://img.shields.io/badge/Nginx-009639?style=flat&amp;logoColor=white&amp;logo=nginx" alt="Nginx" height="20">
</p>

JevE 인재 검색 서비스의 화면입니다. 인재를 찾는 담당자(User1)는 "신한은행 app 프로젝트 할 건데, 프론트 맡을 만한 사람"처럼 문장으로 묻고, 결과를 인물·프로젝트·기술·고객사가 이어진 관계 그래프로 봅니다. 데이터 관리자(User2)는 정규화가 확신하지 못한 이력을 검토하고 마스터와 별칭 사전을 관리합니다.

JevE는 엔티티 정규화 Agent와 관계형 인재 지식 그래프를 결정 모델(Jev) 기반으로 만든 서비스입니다. 자유롭게 적은 프로젝트 이력을 회사 표준 코드로 정규화하고, 그 결과로 만든 인재 지식 그래프에서 사람을 찾습니다.

[화면 흐름](#화면-흐름) · [인재 검색](#인재-검색) · [관계 그래프](#관계-그래프) · [관리자 화면](#관리자-화면) · [단축키](#단축키) · [전체 구성](#전체-구성) · [실행](#실행)

## 화면 흐름

<p align="center">
  <img src="assets/readme/user-flow.png" alt="User1 인재 검색, User2 정규화 검토 흐름" width="1120">
</p>

로그인하면 계정 권한에 따라 첫 화면이 갈립니다. `USER`는 검색 홈(`/search`), `ADMIN`은 관리자 홈(`/admin`)으로 이동합니다.

<div align="center">

|                                  로그인                                  |                                     검색 홈                                     |
| :----------------------------------------------------------------------: | :-----------------------------------------------------------------------------: |
| <img src="assets/readme/screen-login.png" alt="로그인 화면" width="440"> | <img src="assets/readme/screen-search-home.png" alt="검색 홈 화면" width="440"> |

</div>

## 인재 검색

검색 홈에서 문장으로 질문하면 결과 화면으로 넘어갑니다. 찾은 사람은 추천순으로 나오고, 사람마다 "Kafka 52개월 (써 본 사람 보통 30개월), 진행 중"처럼 이유가 붙습니다. 순서를 정하는 방법은 [jeve-graphdb의 추천 알고리즘](https://github.com/JevExplore/jeve-graphdb#추천-알고리즘)에 있습니다. 이름 옆에는 `투입 중`이나 `투입 가능`이 붙고, 투입 중이면 언제까지인지도 나옵니다. 서버가 아직 모르는 사람은 비워 둡니다. 투입 가능한 사람 먼저나 이름순으로 바꿀 수 있습니다.

결과가 많으면 "Java 써 본 사람 6명"처럼 더 좁힐 조건을 추천합니다. 5명이 안 되면 빼거나 넓힐 조건과, 조건이 하나만 안 맞는 사람을 보여줍니다. 필터 탭에서는 기간(최근 1·3·5년, 연도 범위), 역할, 기술, 프로젝트, 사업, 고객사로 결과를 좁힙니다.

검색하지 못하면 이유에 따라 안내가 다릅니다. 맞는 사람이 없을 때, 표현을 못 찾았을 때, 데이터에 없는 정보일 때, 조건이 없을 때, 인재 검색이 아닌 질문일 때, 막힌 질문일 때, 너무 복잡하거나 시간이 다 됐을 때를 나눕니다. 조건이 없거나 인재 검색이 아닌 질문처럼 고쳐 물으면 되는 경우에는 바로 눌러 볼 예시 질문도 붙습니다.

### 이어 묻기와 되돌아가기

결과 위에서 "그중에 Java 해본 사람"처럼 이어 물으면 앞 조건을 유지한 채 범위를 좁힙니다. '뒤로'를 누르면 앞 질문의 결과로 돌아가고, 거기서 다른 질문을 하면 그 자리에서 갈라집니다. 이어 물은 질문은 갈래대로 들여서 보여 줍니다. 왼쪽 기록에서 지난 검색을 다시 열면 지금 그래프로 결과를 다시 만듭니다.

### 인물 상세와 비교

인물을 누르면 상세 창이 열리고 주요 기술과 도메인, 미리 만들어 둔 3줄 요약, 경력·기술·자격·포상 탭을 보여줍니다. 지금 투입 중인지, 언제까지 어떤 프로젝트를 하는지도 나오고, 다음 일이 잡혀 있으면 시작하는 달이 붙습니다. 창을 닫지 않고 이전, 다음 버튼으로 목록 순서대로 넘겨 볼 수 있고, 넘겨도 보던 탭이 유지됩니다. 그래프를 펼쳐서 나온 사람도 상세를 볼 수 있습니다. '비슷한 인재' 탭은 역할, 기술, 고객사, 도메인 경험이 많이 겹치는 사람을 다섯 명까지 보여줍니다.

목록의 체크박스나 그래프, 상세 창의 '비교에 담기' 버튼으로 두 명에서 다섯 명까지 담으면 역할·기술·고객사·도메인별 기간과 마지막 참여를 한 표로 비교합니다. 정렬을 바꾸거나 이어 물어도 담은 사람은 남습니다.

<div align="center">

|                                     검색 결과와 추천 이유                                     |                                     인물 상세                                     |
| :-------------------------------------------------------------------------------------------: | :-------------------------------------------------------------------------------: |
| <img src="assets/readme/screen-result-free.png" alt="추천 이유가 붙은 검색 결과" width="440"> | <img src="assets/readme/screen-person-detail.png" alt="인물 상세 창" width="440"> |
|                                        **비슷한 인재**                                        |                                   **인물 비교**                                   |
|     <img src="assets/readme/screen-similar-people.png" alt="비슷한 인재 탭" width="440">      | <img src="assets/readme/screen-compare.png" alt="세 명을 비교한 표" width="440">  |

</div>

화면의 인물과 이력은 모두 가상 데이터입니다.

## 관계 그래프

같은 결과를 세 가지 배치로 볼 수 있습니다. 결과 인물에 마우스를 올리면 그 사람의 근거가 된 프로젝트와 기술만 강조하고, 선 위에 차수와 역할을 표시합니다. 펼치기 버튼을 켜고 노드를 누르면 연결된 이웃을 펼칩니다(기본은 꺼져 있어 누르면 선택·강조만 합니다). 고른 사람 아래에는 상세보기와 비교에 담기 버튼이 나옵니다.

<div align="center">

|                                  자유 배치                                   |                                  줄 배치                                   |                                   2.5D 층 보기                                   |
| :--------------------------------------------------------------------------: | :------------------------------------------------------------------------: | :------------------------------------------------------------------------------: |
| <img src="assets/readme/screen-result-free.png" alt="자유 배치" width="290"> | <img src="assets/readme/screen-result-line.png" alt="줄 배치" width="290"> | <img src="assets/readme/screen-result-layer.png" alt="2.5D 층 보기" width="290"> |
|                        Cytoscape fcose로 관계를 펼침                         |              도메인·고객사·사업·프로젝트·사람·기술 줄로 정렬               |                     three.js로 도메인부터 기술까지 층을 나눔                     |

</div>

줄 배치는 노드 유형별로 열을 나누고, 열 안의 순서는 선이 덜 엇갈리게 계산합니다(elkjs). elkjs는 무거워서 줄 배치를 처음 고를 때만 불러옵니다.

## 관리자 화면

관리자 홈은 정규화 진행률, 갈래별 검토 대기, 확신도 분포, 반복해서 걸리는 표기를 보여줍니다. 검토 대기에서는 원천 표기와 Jev가 고른 후보, 확신도를 보고 승인하거나 작성자에게 수정을 요청합니다. 승인하면서 그 표기를 별칭 사전에 등록할 수도 있습니다. 승인하면 다음 카드가 바로 열려서 키보드만으로 이어서 검토할 수 있습니다.

<div align="center">

|                                     관리자 홈                                     |                                  검토 대기                                  |
| :-------------------------------------------------------------------------------: | :-------------------------------------------------------------------------: |
|    <img src="assets/readme/screen-admin-home.png" alt="관리자 홈" width="440">    |   <img src="assets/readme/screen-review.png" alt="검토 대기" width="440">   |
|                                   **별칭 사전**                                   |                              **마스터 데이터**                              |
| <img src="assets/readme/screen-alias-dictionary.png" alt="별칭 사전" width="440"> | <img src="assets/readme/screen-master.png" alt="마스터 데이터" width="440"> |
|                                   **수정 요청**                                   |                                **처리 내역**                                |
|  <img src="assets/readme/screen-change-request.png" alt="수정 요청" width="440">  | <img src="assets/readme/screen-change-log.png" alt="처리 내역" width="440"> |

</div>

목록에 없는 고객사나 기술은 수정 요청에 모입니다. 마스터에 추가하면 관련 검토 카드가 다시 판정됩니다. 처리 내역에는 사람의 결정, 자동 확정, 사전 등록, 마스터 추가가 누가 언제 했는지와 함께 남습니다.

## 단축키

<div align="center">

|     화면      |    키     |                        동작                        |
| :-----------: | :-------: | :------------------------------------------------: |
|   검색 결과   |    `/`    |             이어 묻기 입력창으로 이동              |
|   인물 상세   |  `←` `→`  |   이전, 다음 인물 (탭에 포커스가 있으면 탭 이동)   |
|   검토 대기   | `1` ~ `9` |                     후보 선택                      |
|   검토 대기   |    `A`    |             승인 (조각이 하나인 카드)              |
|   검토 대기   |  `Enter`  |        조각이 여러 개인 카드를 한 번에 제출        |
|   검토 대기   |  `↑` `↓`  | 이전, 다음 카드 (후보에 포커스가 있으면 후보 이동) |
| 창, 상세 패널 |   `Esc`   |                        닫기                        |

</div>

검토 단축키는 표나 상세 패널에 포커스가 있을 때만 받습니다. 빠르게 눌러 안 본 카드가 승인되지 않게, 카드가 열리고 0.5초 안에 누른 승인 키는 무시합니다.

## 전체 구성

<p align="center">
  <img src="assets/readme/architecture.png" alt="JevE 전체 기술 아키텍처" width="1120">
</p>

화면은 Nginx가 정적 파일로 내보내고, API는 모두 [jeve-server](https://github.com/JevExplore/jeve-server)의 `/api/v1`을 부릅니다. 검색 에이전트와 정규화 API는 화면에서 직접 부르지 않습니다.

<div align="center">

|                           저장소                           |                      맡은 일                      |               기술               |
| :--------------------------------------------------------: | :-----------------------------------------------: | :------------------------------: |
|                      **jeve-client**                       |        검색 화면, 관리자 화면, 관계 그래프        |    React 19, TypeScript, Vite    |
|  [jeve-server](https://github.com/JevExplore/jeve-server)  | 로그인·권한, 기준 정보, 검색·검토 중계, 질문 기록 |     Spring Boot 4.1, Java 21     |
|     [jeve-jev](https://github.com/JevExplore/jeve-jev)     |         프로필 이력 정규화 워커, 검토 API         |       FastAPI, Python 3.12       |
| [jeve-graphdb](https://github.com/JevExplore/jeve-graphdb) |         Neo4j 그래프 적재, 검색 에이전트          | FastAPI, Python 3.11, Neo4j 5.26 |
|   [jeve-agent](https://github.com/JevExplore/jeve-agent)   |    비교 실험 (Hybrid RAG, Structured Outputs)     |        FastAPI, pgvector         |

</div>

### 로그인 유지

access token은 메모리에만 두고 localStorage, sessionStorage에 저장하지 않습니다. 새로고침하면 HttpOnly `refresh_token` 쿠키로 `/api/v1/auth/refresh`를 불러 다시 받습니다(`src/api/session.ts`). storage에는 복구할지 표시(`jeve.session`)만 남깁니다.

토큰을 실어 보낸 요청이 401을 받으면 refresh를 한 번 시도하고 원래 요청을 다시 보냅니다. 동시에 여러 요청이 401을 받아도 refresh는 한 번만 나갑니다. refresh도 실패하면 로그아웃합니다.

'로그인 상태 유지'를 체크하면 브라우저를 닫았다 열어도 복구하고, 체크하지 않으면 탭을 닫을 때 끝납니다. 권한에 맞지 않는 주소로 들어오면 자기 첫 화면으로 보내지만(`src/router/guards.tsx`), 실제 권한 확인은 서버가 API마다 합니다.

## 실행

Node 22.22 이상(권장 24, `.nvmrc`)과 pnpm이 필요합니다. 설치는 npm 말고 pnpm으로 합니다.

```bash
pnpm install
pnpm dev
```

로그인하려면 [jeve-server](https://github.com/JevExplore/jeve-server)가 `localhost:8080`에 떠 있어야 합니다. `pnpm dev`에서 `/api` 요청은 Vite proxy가 서버로 넘깁니다. 주소는 `VITE_API_PROXY_TARGET`으로 바꿉니다. 서버 local 프로필에는 테스트 계정 `user`, `admin`이 들어 있습니다.

<div align="center">

|       명령       |         내용         |
| :--------------: | :------------------: |
|    `pnpm dev`    |      개발 서버       |
|   `pnpm build`   |  타입 검사 후 빌드   |
|   `pnpm test`    | 단위 테스트 (vitest) |
|   `pnpm lint`    |     ESLint 검사      |
|  `pnpm format`   |    Prettier 적용     |
| `pnpm typecheck` |      타입 검사       |

</div>

PR마다, 그리고 `main`에 머지된 뒤에 CI가 `format:check`, `lint`, `test`, `build`를 돌립니다. 배포는 이미지를 만들어 EKS에 2개 Pod로 올리는 방식입니다. 프로젝트 기간에는 `main`에 머지될 때마다 돌았고, 지금은 수동 실행만 남겨 뒀습니다.

<div align="center">

|      위치       |                               내용                                |
| :-------------: | :---------------------------------------------------------------: |
|  `src/pages/`   |          라우트별 화면 (`user/`, `admin/`, 로그인, 랜딩)          |
| `src/features/` | 검색, 그래프, 기록, 검토, 마스터, 별칭 사전, 처리 내역, 관리자 홈 |
|  `src/common/`  |                  공용 컴포넌트, 훅, 스토어, 유틸                  |
|   `src/api/`    |                   API 호출, 쿼리 키, 세션 복구                    |
|  `src/router/`  |                       라우트와 권한별 이동                        |
|  `src/styles/`  |           색·글자·모서리 토큰 (Figma 변수와 같은 이름)            |

</div>

공용 컴포넌트는 `pnpm dev` 실행 후 `/design-system`에서 볼 수 있습니다. 이슈, 브랜치, PR, 커밋 규칙은 [CLAUDE.md](CLAUDE.md)에 있습니다. 지금까지 만든 것과 다음에 할 일은 [인수인계 문서](https://github.com/JevExplore/jeve-server/blob/main/docs/handover.md)에 정리했습니다.

## 팀

<div align="center">

|  이름  |     역할     |                      담당                       |
| :----: | :----------: | :---------------------------------------------: |
| 김영환 | PM, AI/Data  | 작업 조율, 가상 데이터 생성, 정규화 파이프라인  |
| 문준석 |  TL, Infra   |   시스템 아키텍처 설계, 클라우드 인프라 구성    |
| 박세현 | AI/Data, BE  |        인재 검색 파이프라인 설계와 구현         |
| 손기훈 | FE, BE, Data |  프로젝트 기반 설계, 정규화, 화면 구상과 설계   |
| 황윤희 | AI/Data, BE  | Neo4j 모델링과 적재, 그래프 탐색 기반 질의 처리 |

</div>

2026.11.02 ~ 2026.12.18
