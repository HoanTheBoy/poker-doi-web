// Poker Đôi: the glass controls of the table, mounted into the static page.
// The page (index.html) keeps the game; it calls window.GlassUI with plain data and callbacks,
// and these components draw them with Liquid Glass UI (installed as is in components/liquid-glass).
import './styles.css'

import { memo, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { HugeiconsIcon } from '@hugeicons/react'
import { BulbIcon, Home01Icon, LeftToRightListNumberIcon, MoreHorizontalIcon, RefreshIcon, SmileIcon } from '@hugeicons/core-free-icons'

import { GlassButton, GlassTabs } from './components/liquid-glass'
import { GlassPopover, GlassPopoverClose, GlassPopoverContent, GlassPopoverDescription, GlassPopoverTitle, GlassPopoverTrigger } from './components/liquid-glass/glass-popover'
import { GlassDropdownMenu, GlassDropdownMenuContent, GlassDropdownMenuItem, GlassDropdownMenuTrigger } from './components/liquid-glass/glass-dropdown-menu'
import { RangeSlider } from './components/liquid-glass/controls/RangeSlider'
import { Switch } from './components/liquid-glass/controls/Switch'

/* ---------- Data the page hands over ---------- */

type Raise = { title: string; min: number; max: number; start: number; quick: [string, number][]; onConfirm: (to: number) => void }
type Act = { key: 'fold' | 'check' | 'call' | 'raise'; label: string; suggest: boolean; onPress?: () => void; raise?: Raise }
type Coach = {
  computing?: boolean
  handText?: string
  equity?: number
  equityText?: string
  draw?: string
  suggestion?: string
  reason?: string
  waiting?: boolean
  review?: string
  moves: [string, string][]
}
type Toolbar = {
  coach: Coach | null
  hints: boolean
  onHints: (on: boolean) => void
  emotes: string[] | null
  onEmote: (e: string) => void
  log: string[] | null
  onLobby: () => void
  onReset: () => void
}

/* ---------- Mounting ---------- */

const roots = new Map<Element, Root>()
const drawn = new WeakMap<Element, string>()
/* What a set of controls shows, without its callbacks. The page's callbacks only call its own
   functions, so when this text is the same the glass already on screen is right: skip the redraw,
   which is what made the glass re-measure and repaint after every move. */
function sig(data: unknown) {
  return JSON.stringify(data, (_k, v) => (typeof v === 'function' ? undefined : v)) ?? 'null'
}
function mount(el: Element | null, node: ReactNode, data: unknown) {
  if (!el) return
  window.__glassMounts = (window.__glassMounts || 0) + 1
  const key = sig(data)
  if (drawn.get(el) === key) return
  drawn.set(el, key)
  let root = roots.get(el)
  if (!root) {
    root = createRoot(el)
    roots.set(el, root)
  }
  const r = root
  window.__glassRenders = (window.__glassRenders || 0) + 1
  // Synchronous, so the page can read the new buttons right after it changes the game.
  flushSync(() => r.render(node))
}

/* ---------- Actions: fold, check or call, bet or raise ---------- */

const TONE: Record<Act['key'], string> = {
  fold: 'bg-stone-100 text-stone-800 border border-black/10',
  check: 'bg-emerald-700 text-white',
  call: 'bg-emerald-700 text-white',
  raise: 'bg-amber-400 text-amber-950',
}
const RING = 'suggest outline-3 outline-offset-3 outline-amber-300'

function Actions({ acts }: { acts: Act[] }) {
  return (
    <>
      {acts.map((a) =>
        a.raise ? (
          <RaiseButton key={a.key} act={a} raise={a.raise} />
        ) : (
          <GlassButton key={a.key} material="tinted" size="lg" onClick={a.onPress} className={`w-full font-semibold ${TONE[a.key]} ${a.suggest ? RING : ''}`}>
            {a.label}
          </GlassButton>
        ),
      )}
    </>
  )
}

// The raise popover. Dragging changes only RaisePanel's own state: the popover around it, the
// action row and the page are not drawn again on each move, so the drag stays at the display's pace.
// The page redraws the action row now and then (a coach result, a message); `same` keeps the
// popover as it is when nothing it shows has changed.
const same = (a: { act: Act; raise: Raise }, b: { act: Act; raise: Raise }) =>
  a.act.label === b.act.label &&
  a.act.suggest === b.act.suggest &&
  a.raise.title === b.raise.title &&
  a.raise.min === b.raise.min &&
  a.raise.max === b.raise.max &&
  a.raise.start === b.raise.start &&
  a.raise.quick.join() === b.raise.quick.join()

const RaiseButton = memo(function RaiseButton({ act, raise }: { act: Act; raise: Raise }) {
  // A fresh panel (and value) each time the popover opens.
  const [opened, setOpened] = useState(0)
  const confirm = useRef(raise.onConfirm)
  confirm.current = raise.onConfirm
  if (window.__raiseRenders !== undefined) window.__raiseRenders++
  return (
    <GlassPopover onOpenChange={(open) => open && setOpened((n) => n + 1)}>
      <GlassPopoverTrigger {...FILL} className={`w-full bg-amber-400! text-amber-950! border-amber-500/40! font-semibold ${act.suggest ? RING : ''}`}>{act.label}</GlassPopoverTrigger>
      <GlassPopoverContent over="edge" side="top" align="end" className="w-80">
        <div id="raisebox" className="flex flex-col gap-3">
          <GlassPopoverTitle className="text-[17px] font-semibold">{raise.title}</GlassPopoverTitle>
          <GlassPopoverDescription className="text-[14px] opacity-75">Kéo để chọn số chip, hoặc bấm chọn nhanh.</GlassPopoverDescription>
          <RaisePanel key={opened} min={raise.min} max={raise.max} start={raise.start} quick={raise.quick} onConfirm={(to) => confirm.current(to)} />
        </div>
      </GlassPopoverContent>
    </GlassPopover>
  )
}, same)

function RaisePanel({ min, max, start, quick, onConfirm }: { min: number; max: number; start: number; quick: [string, number][]; onConfirm: (to: number) => void }) {
  const clamp = (v: number) => Math.max(min, Math.min(max, Math.round(v)))
  const [to, setTo] = useState(() => clamp(start))
  return (
    <>
      {/* touch-none: a finger that drifts up or down while dragging stays on the slider instead of scrolling the page. */}
      <div className="touch-none py-1">
        <RangeSlider label="Số chip" showValue={false} value={to} onChange={(v) => setTo(clamp(v))} min={min} max={max} step={1} size="lg" color="#7a4a00" />
      </div>
      <p id="raise-val" className="m-0 h-6 text-[18px] leading-6 font-bold tabular-nums">
        {to.toLocaleString('vi-VN')} chip{to === max ? ' (tất tay)' : ''}
      </p>
      <div className="grid grid-cols-4 gap-1.5">
        {quick.map(([label, v]) => (
          <button key={label} type="button" onClick={() => setTo(clamp(v))} className="h-11 rounded-full bg-black/[0.07] px-1 text-[13px] font-semibold active:bg-black/15">
            {label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <GlassPopoverClose>Thôi</GlassPopoverClose>
        <GlassPopoverClose variant="solid" onClick={() => onConfirm(to)}>
          Xác nhận
        </GlassPopoverClose>
      </div>
    </>
  )
}

/* ---------- The row under the table: hints, emotes, the hand's story, more ---------- */

// The popup glass takes its colour from the page behind it (the dark table) unless the control is
// painted in its own fill: `data-glass-fill` makes these buttons white glass with dark, larger icons.
const TOOL = 'bg-[#f6faf7]! text-emerald-950! border-black/10! font-semibold [&_svg]:size-5! [&_svg]:text-emerald-900'
const FILL = { 'data-glass-fill': '' } as Record<string, string>

function Meter({ value, text }: { value: number; text: string }) {
  return (
    <div role="img" aria-label={'Khả năng thắng ' + text} className="h-2.5 overflow-hidden rounded-full bg-black/10 dark:bg-white/15">
      <i className="block h-full rounded-full bg-[linear-gradient(90deg,#d9534f,#f2c14e_50%,#2f9e63)]" style={{ width: Math.round(value * 100) + '%' }} />
    </div>
  )
}

function CoachBody({ c }: { c: Coach }) {
  if (c.review) return <p className="m-0">{c.review}</p>
  if (c.computing) return <p className="m-0 opacity-70">Đang tính…</p>
  return (
    <>
      <p className="m-0 font-semibold">Bài của bạn: {c.handText}</p>
      {c.equity != null && (
        <div className="flex flex-col gap-1">
          <Meter value={c.equity} text={c.equityText ?? ''} />
          <p className="m-0 text-[13px] opacity-75">Khả năng thắng ước tính: {c.equityText} (so với một tay bài bất kỳ)</p>
        </div>
      )}
      {c.draw && <p className="m-0 text-[14px]">{c.draw}</p>}
      {c.suggestion ? (
        <div className="rounded-2xl bg-amber-300/25 px-3 py-2">
          <p className="m-0 font-semibold">Gợi ý: {c.suggestion}</p>
          {c.reason && <p className="m-0 text-[14px]">{c.reason}</p>}
        </div>
      ) : (
        c.waiting && <p className="m-0 text-[14px] opacity-75">Gợi ý nước đi sẽ hiện khi tới lượt bạn.</p>
      )}
    </>
  )
}

function Tools({ t }: { t: Toolbar }) {
  return (
    <>
      {t.coach && (
        <GlassPopover>
          <GlassPopoverTrigger {...FILL} className={TOOL}>
            <HugeiconsIcon icon={BulbIcon} />
            Gợi ý
          </GlassPopoverTrigger>
          <GlassPopoverContent over="edge" side="top" align="start" className="w-[22rem]">
            <div className="flex max-h-[min(70vh,34rem)] min-h-0 flex-col gap-3 overflow-y-auto" id="coach">
              <GlassPopoverTitle className="text-[17px] font-semibold">Gợi ý cho bạn</GlassPopoverTitle>
              <CoachBody c={t.coach} />
              {t.coach.moves.length > 0 && (
                <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[14px]">
                  {t.coach.moves.map(([name, what]) => (
                    <div key={name} className="contents">
                      <dt className="font-semibold">{name}</dt>
                      <dd className="m-0 opacity-80">{what}</dd>
                    </div>
                  ))}
                </dl>
              )}
              <Switch label="Tô viền nút nên đi" checked={t.hints} onChange={t.onHints} size="sm" color="#1f7a52" />
              <GlassPopoverClose>Đóng</GlassPopoverClose>
            </div>
          </GlassPopoverContent>
        </GlassPopover>
      )}
      {t.emotes && (
        <GlassPopover>
          <GlassPopoverTrigger {...FILL} aria-label="Biểu cảm" className={`w-12 px-0! ${TOOL}`}>
            <HugeiconsIcon icon={SmileIcon} />
          </GlassPopoverTrigger>
          <GlassPopoverContent over="edge" side="top" className="w-60">
            <GlassPopoverTitle className="mb-2 text-[15px] font-semibold">Gửi biểu cảm</GlassPopoverTitle>
            <div className="grid grid-cols-3 gap-1.5">
              {t.emotes.map((e) => (
                <GlassPopoverClose key={e} aria-label={'Gửi biểu cảm ' + e} className="text-[24px]" onClick={() => t.onEmote(e)}>
                  {e}
                </GlassPopoverClose>
              ))}
            </div>
          </GlassPopoverContent>
        </GlassPopover>
      )}
      {t.log && (
        <GlassPopover>
          <GlassPopoverTrigger {...FILL} aria-label="Diễn biến ván này" className={`w-12 px-0! ${TOOL}`}>
            <HugeiconsIcon icon={LeftToRightListNumberIcon} />
          </GlassPopoverTrigger>
          <GlassPopoverContent over="edge" side="top" align="end" className="w-72">
            <GlassPopoverTitle className="mb-2 text-[15px] font-semibold">Diễn biến ván này</GlassPopoverTitle>
            {t.log.length ? (
              <ol id="log" className="m-0 flex max-h-60 min-h-0 list-decimal flex-col gap-0.5 overflow-y-auto pl-5 text-[14px]">
                {t.log.map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ol>
            ) : (
              <p className="m-0 text-[14px] opacity-75">Chưa có nước đi nào.</p>
            )}
          </GlassPopoverContent>
        </GlassPopover>
      )}
      <GlassDropdownMenu>
        <GlassDropdownMenuTrigger {...FILL} aria-label="Thêm" className={`h-12 w-12 ${TOOL}`}>
          <HugeiconsIcon icon={MoreHorizontalIcon} />
        </GlassDropdownMenuTrigger>
        <GlassDropdownMenuContent side="top" align="end">
          <GlassDropdownMenuItem onSelect={t.onLobby}>
            <HugeiconsIcon icon={Home01Icon} />
            Về sảnh
          </GlassDropdownMenuItem>
          <GlassDropdownMenuItem onSelect={t.onReset}>
            <HugeiconsIcon icon={RefreshIcon} />
            Chơi lại từ đầu
          </GlassDropdownMenuItem>
        </GlassDropdownMenuContent>
      </GlassDropdownMenu>
    </>
  )
}

/* ---------- The page's API ---------- */

type Tab = 'play' | 'rules'

const GlassUI = {
  ready: true,
  actions(el: Element | null, acts: Act[]) {
    mount(el, <Actions acts={acts} />, ['a', acts])
  },
  deal(el: Element | null, label: string | null, onPress: () => void) {
    mount(
      el,
      label ? (
        <GlassButton material="tinted" size="lg" onClick={onPress} className="w-full bg-amber-400 font-semibold text-amber-950">
          {label}
        </GlassButton>
      ) : null,
      ['d', label],
    )
  },
  tools(el: Element | null, t: Toolbar | null) {
    mount(el, t ? <Tools t={t} /> : null, ['t', t])
  },
  nav(el: Element | null, value: Tab, onChange: (v: Tab) => void) {
    mount(
      el,
      <GlassTabs<Tab>
        aria-label="Trang"
        value={value}
        onValueChange={onChange}
        size="md"
        className="bg-white/90! [&>*]:text-neutral-800!"
        highlightClassName="bg-amber-300"
        options={[
          { value: 'play', label: 'Bàn chơi' },
          { value: 'rules', label: 'Học luật' },
        ]}
      />,
      ['n', value],
    )
  },
}

declare global {
  interface Window {
    GlassUI?: typeof GlassUI
    /** Tests only: counts how often the raise popover is drawn. */
    __raiseRenders?: number
    /** Tests only: counts how often any glass control set is actually redrawn. */
    __glassRenders?: number
    /** Tests only: how often the page asked for a redraw (each one was drawn before this change). */
    __glassMounts?: number
  }
}
window.GlassUI = GlassUI
