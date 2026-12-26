import { useState, type ReactNode } from 'react'

import {
  Avatar,
  Badge,
  Button,
  Checkbox,
  DropdownButton,
  Icon,
  ICON_NAMES,
  IconButton,
  Kbd,
  JevELogo,
  LegendItem,
  Pagination,
  Profile,
  Radio,
  SearchField,
  SidebarItem,
  Segmented,
  Skeleton,
  TextField,
  type BadgeTone,
} from '@/common/components'

const TEXT_STYLES = [
  ['text-title-display', 'Title/Display 36'],
  ['text-title-large', 'Title/Large 28'],
  ['text-title-page', 'Title/Page 24'],
  ['text-title-panel', 'Title/Panel 18'],
  ['text-title-card', 'Title/Card 16'],
  ['text-label-eyebrow', 'Label/Eyebrow 14'],
  ['text-label-button', 'Label/Button 15'],
  ['text-label-strong', 'Label/Strong 14'],
  ['text-label-nav', 'Label/Nav 14'],
  ['text-body-lead', 'Body/Lead 15'],
  ['text-body-large', 'Body/Large 14'],
  ['text-body-strong', 'Body/Strong 13'],
  ['text-body-medium', 'Body/Medium 13'],
  ['text-body', 'Body/Regular 13'],
  ['text-small-strong', 'Small/Strong 12'],
  ['text-small-medium', 'Small/Medium 12'],
  ['text-small', 'Small/Regular 12'],
  ['text-caption-strong', 'Caption/Strong 11'],
  ['text-caption', 'Caption/Regular 11'],
  ['text-badge', 'Badge 11'],
] as const

const SWATCHES = [
  ['bg-page', 'bg/page'],
  ['bg-surface', 'bg/surface'],
  ['bg-subtle', 'bg/subtle'],
  ['bg-brand', 'bg/brand'],
  ['bg-brand-accent', 'bg/brand-accent'],
  ['bg-brand-subtle', 'bg/brand-subtle'],
  ['bg-selected', 'bg/selected'],
  ['bg-data-positive', 'data/positive'],
  ['bg-data-caution', 'data/caution'],
  ['bg-data-negative', 'data/negative'],
  ['bg-data-done', 'data/done'],
  ['bg-data-waiting', 'data/waiting'],
  ['bg-data-idle', 'data/idle'],
] as const

const TONES: BadgeTone[] = ['neutral', 'success', 'info', 'warning', 'danger', 'outline']

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-subtle bg-surface p-6">
      <h2 className="text-title-panel">{title}</h2>
      {children}
    </section>
  )
}

/** 개발 중에만 열리는 컴포넌트 카탈로그 (/design-system) */
export default function DesignSystemPage() {
  const [tab, setTab] = useState('all')
  const [smallTab, setSmallTab] = useState('person')
  const [page, setPage] = useState(1)
  const [candidate, setCandidate] = useState('pl')

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 p-8">
      <h1 className="text-title-page">JevE Design System</h1>

      <Section title="Color">
        <div className="grid grid-cols-4 gap-3">
          {SWATCHES.map(([cls, name]) => (
            <div key={name} className="flex items-center gap-2">
              <span className={`size-8 rounded-sm border border-subtle ${cls}`} />
              <span className="text-small text-secondary">{name}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Typography">
        <div className="grid grid-cols-2 gap-x-8 gap-y-2">
          {TEXT_STYLES.map(([cls, name]) => (
            <p key={cls} className={cls}>
              {name} · 인재 검색
            </p>
          ))}
        </div>
      </Section>

      <Section title="Icon">
        <div className="flex flex-wrap gap-3 text-icon-default">
          {ICON_NAMES.map((name) => (
            <span key={name} title={name}>
              <Icon name={name} />
            </span>
          ))}
        </div>
      </Section>

      <Section title="Button">
        <div className="flex flex-wrap items-center gap-3">
          <Button className="w-[360px]">로그인</Button>
          <Button className="w-[360px]" disabled>
            로그인
          </Button>
          <Button variant="secondary" className="w-40">
            취소
          </Button>
          <IconButton icon="chevron-right" aria-label="다음" />
          <Kbd>/</Kbd>
          <Button variant="tonal" className="w-40">
            사전에 추가
          </Button>
          <Button size="small" variant="secondary" className="w-24">
            역할 지정
          </Button>
          <Button size="small" variant="tonal" className="w-24">
            사전에 추가
          </Button>
        </div>
      </Section>

      <Section title="Text Field">
        <div className="grid grid-cols-3 gap-6">
          <TextField label="아이디" leadingIcon="user" placeholder="아이디를 입력하세요" />
          <TextField
            label="비밀번호"
            leadingIcon="lock"
            type="password"
            placeholder="비밀번호를 입력하세요"
            helperText="영문, 숫자 포함 8자 이상"
          />
          <TextField
            label="아이디"
            leadingIcon="user"
            placeholder="아이디를 입력하세요"
            errorText="아이디 또는 비밀번호가 올바르지 않습니다."
          />
        </div>
        <div className="flex items-center gap-6">
          <SearchField aria-label="검색" placeholder="코드 · 이름 · 표기" />
          <DropdownButton label="확신도" />
          <DropdownButton label="3일 이상" count={3} />
        </div>
      </Section>

      <Section title="Checkbox · Radio">
        <div className="flex items-center gap-6">
          <Checkbox>로그인 상태 유지</Checkbox>
          <Checkbox defaultChecked>로그인 상태 유지</Checkbox>
          {['pm', 'pl'].map((value) => (
            <Radio
              key={value}
              name="candidate"
              value={value}
              checked={candidate === value}
              onChange={() => setCandidate(value)}
            >
              <span className="text-body text-primary">{value.toUpperCase()}</span>
            </Radio>
          ))}
        </div>
      </Section>

      <Section title="Logo · Sidebar Item · Legend">
        <div className="flex items-center gap-6">
          <JevELogo className="h-7" />
          <span className="rounded-md bg-brand p-2">
            <JevELogo tone="white" className="h-7" />
          </span>
        </div>
        <nav className="flex w-60 flex-col gap-0.5">
          <SidebarItem to="/design-system" icon="home" label="현재 화면 (선택됨)" count={23} />
          <SidebarItem to="/admin/review" icon="check" label="다른 메뉴" count={23} />
        </nav>
        <div className="flex gap-3.5">
          <LegendItem dotClassName="bg-data-positive">높음</LegendItem>
          <LegendItem dotClassName="bg-data-caution">중간</LegendItem>
          <LegendItem dotClassName="bg-data-negative">낮음</LegendItem>
          <LegendItem dotClassName="bg-data-idle">대기</LegendItem>
        </div>
      </Section>

      <Section title="Badge · Avatar · Profile">
        <div className="flex items-center gap-2">
          {TONES.map((tone) => (
            <Badge key={tone} tone={tone}>
              승인
            </Badge>
          ))}
          <Badge>아주 긴 배지 텍스트가 들어가면 160px에서 말줄임 처리되는지 확인하는 문장</Badge>
        </div>
        <div className="flex items-center gap-6">
          <Avatar name="김지수" />
          <Profile name="김지수" role="User2 · 정규화 검토" className="w-[215px]" />
        </div>
      </Section>

      <Section title="Segmented · Pagination">
        <Segmented
          aria-label="유형"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'all', label: '전체', count: 23 },
            { value: 'project', label: '고객사·프로젝트', count: 9 },
            { value: 'role', label: '역할', count: 8 },
            { value: 'tech', label: '기술', count: 6 },
          ]}
        />
        <Segmented
          size="small"
          aria-label="필터"
          value={smallTab}
          onChange={setSmallTab}
          className="w-[300px]"
          options={[
            { value: 'person', label: '사람', count: 8 },
            { value: 'project', label: '프로젝트', count: 3 },
          ]}
        />
        <Pagination page={page} totalPages={8} onChange={setPage} />
        <Pagination page={page} totalPages={8} onChange={setPage} disabled />
      </Section>

      <Section title="Skeleton">
        <div className="flex w-[480px] flex-col gap-3">
          <Skeleton className="w-2/3" />
          <Skeleton className="w-1/2" />
          <div className="flex items-center gap-3">
            <Skeleton className="size-8.5 rounded-full" />
            <Skeleton className="w-40" />
          </div>
        </div>
      </Section>
    </div>
  )
}
