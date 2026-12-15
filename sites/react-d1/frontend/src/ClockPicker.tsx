import { useEffect, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui/button'

type Meridiem = 'AM' | 'PM' | ''
export type ClockParts = { hour: string; minute: string; period: Meridiem }
const validTime = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value)

export function toAmPm(value: string): ClockParts {
  if (!validTime(value)) return { hour: '', minute: '', period: '' }
  const hour = Number(value.slice(0, 2))
  return { hour: String(hour % 12 || 12).padStart(2, '0'), minute: value.slice(3), period: hour < 12 ? 'AM' : 'PM' }
}

export function fromAmPm(hour: string, minute: string, period: string): string {
  if (!/^(0[1-9]|1[0-2])$/.test(hour) || !/^([0-5]\d)$/.test(minute) || !['AM', 'PM'].includes(period)) return ''
  return String(Number(hour) % 12 + (period === 'PM' ? 12 : 0)).padStart(2, '0') + ':' + minute
}

/** One visible time field; the popover uses native selection (including AM/PM).
 * Values are stored as HH:mm (24-hour Malaysia wall time) for API compatibility.
 */
export function ClockPicker({ id, label, value, onChange, disabled = false }: {
  id: string; label: string; value: string; onChange: (value: string) => void; disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [parts, setParts] = useState<ClockParts>(() => toAmPm(value))
  const wrapper = useRef<HTMLDivElement>(null)
  useEffect(() => { setParts(toAmPm(value)) }, [value])
  useEffect(() => {
    if (!open) return
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !wrapper.current?.contains(event.target)) setOpen(false)
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') { event.stopPropagation(); setOpen(false); wrapper.current?.querySelector('button')?.focus() }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape, true)
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape, true) }
  }, [open])
  function change(field: keyof ClockParts, selected: string) {
    const next = { ...parts, [field]: selected } as ClockParts
    setParts(next)
    onChange(fromAmPm(next.hour, next.minute, next.period))
  }
  const display = validTime(value) ? (() => {
    const result = toAmPm(value)
    return result.hour + ':' + result.minute + ' ' + result.period
  })() : 'Select time'
  const optionStyle = 'h-10 min-w-0 w-full rounded-md border border-input bg-background px-1 text-sm'
  return <div className="clock-picker relative min-w-0" ref={wrapper} data-popover-open={open}>
    <button id={id} type="button" disabled={disabled} aria-label={label} aria-expanded={open} aria-controls={id + 'Options'}
      className="clock-trigger flex w-full h-10 items-center justify-between gap-2 rounded-md border bg-background px-3 text-sm text-left disabled:opacity-50"
      onClick={() => setOpen(current => !current)}>
      <span className={validTime(value) ? '' : 'text-muted-foreground'}>{display}</span><ChevronDown size={16} aria-hidden="true" />
    </button>
    {open && <div id={id + 'Options'} className="clock-options absolute z-50 mt-1 w-[min(19rem,85vw)] max-w-full rounded-lg border bg-card p-3 shadow-lg"
      role="group" aria-label={label + ' time selection'}>
      <div className="grid grid-cols-3 gap-2">
        <label className="gap-1 text-xs">Hour
          <select id={id + 'Hour'} aria-label={label + ' hour'} className={optionStyle} value={parts.hour} onChange={e => change('hour', e.target.value)}>
            <option value="">Hour</option>{Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map(hour => <option key={hour} value={hour}>{hour}</option>)}
          </select>
        </label>
        <label className="gap-1 text-xs">Minute
          <select id={id + 'Minute'} aria-label={label + ' minute'} className={optionStyle} value={parts.minute} onChange={e => change('minute', e.target.value)}>
            <option value="">Min</option>{Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0')).map(minute => <option key={minute} value={minute}>{minute}</option>)}
          </select>
        </label>
        <label className="gap-1 text-xs">AM/PM
          <select id={id + 'Period'} aria-label={label + ' AM/PM'} className={optionStyle} value={parts.period} onChange={e => change('period', e.target.value)}>
            <option value="">AM/PM</option><option value="AM">AM</option><option value="PM">PM</option>
          </select>
        </label>
      </div>
      <div className="mt-3 flex justify-end"><Button id={id + 'Done'} type="button" size="sm" variant="outline" onClick={() => setOpen(false)}>Done</Button></div>
    </div>}
  </div>
}
