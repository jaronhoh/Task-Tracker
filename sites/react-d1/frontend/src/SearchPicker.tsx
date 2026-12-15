import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'

type Option = {value:string;label:string;color?:string;searchText?:string;disabled?:boolean;columns?:string[]}
type Action = {label:string;disabled?:boolean;onClick:()=>void}
export function colorOption(color:string):Option {
  const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)).join(', ')
  return {value:color,label:color,color,searchText:`${color} rgb(${rgb})`}
}
export function SearchPicker({id,label,listLabel=label,value,options,onChange,disabled=false,placeholder='Select…',actions=[],up=false,actionsAtTop=false,columnHeaders}:{id?:string;label:string;listLabel?:string;value:string;options:Option[];onChange:(value:string)=>void;disabled?:boolean;placeholder?:string;actions?:Action[];up?:boolean;actionsAtTop?:boolean;columnHeaders?:string[]}) {
  const uid=useId(),listId=`${uid}-options`
  const root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null),input=useRef<HTMLInputElement>(null)
  const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[active,setActive]=useState(0),[above,setAbove]=useState(up)
  const filtered=options.filter(o=>(o.searchText??o.label).toLocaleLowerCase().includes(query.toLocaleLowerCase()))
  const selected=options.find(o=>o.value===value)
  const activeOption=filtered[active]
  // A visual header never participates in listbox selection. Reserve the same
  // indicator width on every row so the column labels cannot drift.
  const headed=!!columnHeaders?.length
  const columnGrid='grid grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)_minmax(0,1fr)] gap-2 text-xs'
  function close(restore=true){setOpen(false);if(restore)trigger.current?.focus()}
  function show(){if(disabled)return;const rect=root.current?.getBoundingClientRect(),dialog=root.current?.closest('[role=dialog]')?.getBoundingClientRect();if(rect){const bottom=Math.min(window.innerHeight,dialog?.bottom??window.innerHeight),top=Math.max(0,dialog?.top??0);setAbove(up||(bottom-rect.bottom<260&&rect.top-top>bottom-rect.bottom))}setQuery('');setActive(Math.max(0,options.findIndex(o=>o.value===value&&!o.disabled)));setOpen(true)}
  function choose(option:Option){if(option.disabled)return;close();onChange(option.value)}
  function move(direction:number){for(let n=1;n<=filtered.length;n++){const next=(active+direction*n+filtered.length)%filtered.length;if(!filtered[next].disabled){setActive(next);break}}}
  useEffect(()=>{if(open)input.current?.focus()},[open])
  useEffect(()=>{if(open)root.current?.querySelector(`[data-option-index="${active}"]`)?.scrollIntoView({block:'nearest'})},[active,open])
  useEffect(()=>{if(!open)return;const outside=(e:PointerEvent)=>{if(!root.current?.contains(e.target as Node))close(false)};document.addEventListener('pointerdown',outside);return()=>document.removeEventListener('pointerdown',outside)},[open])
  return <div ref={root} className="relative min-w-0 search-picker" data-popover-open={open?'true':undefined} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node))setOpen(false)}} onKeyDown={e=>{if(e.key==='Escape'&&open){e.preventDefault();e.stopPropagation();close()}else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(open)move(e.key==='ArrowDown'?1:-1);else show()}else if(e.key==='Enter'&&open&&e.target===input.current){e.preventDefault();if(activeOption)choose(activeOption)}}}>
    <button ref={trigger} id={id} type="button" aria-label={label} aria-haspopup="listbox" aria-expanded={open} aria-controls={open?listId:undefined} disabled={disabled} className="flex min-h-9 w-full items-center justify-between gap-2 rounded-md border bg-card px-3 py-2 text-left" onClick={()=>open?close():show()}>
      <span className="inline-flex min-w-0 items-center gap-2">{selected?.color&&<span className="size-3 shrink-0 rounded-full border" style={{backgroundColor:selected.color}} aria-hidden="true"/>}<span className={selected?'truncate':'text-muted-foreground'}>{selected?.label??placeholder}</span></span><ChevronDown className="size-4 shrink-0" aria-hidden="true"/>
    </button>
    {open&&<div className={`absolute ${above?'bottom-full mb-1':'top-full mt-1'} z-50 w-full min-w-40 rounded-md border bg-card p-1 shadow-lg`}>
      {actionsAtTop&&!!actions.length&&<div className="mb-1 border-b pb-1">{actions.map(action=><button key={action.label} type="button" disabled={action.disabled} className="w-full rounded px-2 py-2 text-left hover:bg-muted" onClick={()=>{close();action.onClick()}}>{action.label}</button>)}</div>}
      <input ref={input} type="text" role="combobox" aria-label={`Search ${label}`} aria-autocomplete="list" aria-expanded="true" aria-controls={listId} aria-activedescendant={activeOption&&!activeOption.disabled?`${uid}-${active}`:undefined} placeholder="Search…" className="mb-1 w-full rounded border bg-card px-2 py-2 text-sm" value={query} onChange={e=>{setQuery(e.target.value);setActive(0)}}/>
      <div className={headed?'max-h-56 overflow-y-auto overscroll-contain scroll-pt-14 bg-card':'contents'}>
        {headed&&<div data-picker-column-headers aria-hidden="true" className="sticky top-0 z-10 flex items-center gap-2 border-b bg-card px-2 py-2 text-muted-foreground font-semibold">
          <span className={columnGrid+' flex-1 min-w-0'}>{columnHeaders?.map((header,i)=><span key={i} className="min-w-0 whitespace-normal break-words">{header}</span>)}</span><span className="w-4 shrink-0"/>
        </div>}
        <div id={listId} role="listbox" aria-label={listLabel} className={headed?'bg-card':'max-h-40 overflow-y-auto overscroll-contain bg-card'}>
          {filtered.map((option,index)=><button id={`${uid}-${index}`} data-option-index={index} key={option.value} type="button" role="option" tabIndex={-1} aria-selected={option.value===value} aria-label={headed&&option.columns?columnHeaders?.map((header,i)=>header+': '+(option.columns?.[i]||'—')).join('; '):undefined} disabled={option.disabled} className={`flex w-full items-center gap-2 rounded px-2 py-2 text-left hover:bg-muted disabled:opacity-50 ${headed?'min-h-11':''} ${index===active?'bg-muted':''}`} onMouseDown={e=>e.preventDefault()} onMouseEnter={()=>setActive(index)} onClick={()=>choose(option)}>{option.color&&<span className="size-3 shrink-0 rounded-full border" style={{backgroundColor:option.color}} aria-hidden="true"/>}<span className="flex-1 min-w-0">{option.columns?<span className={headed?columnGrid:'grid grid-cols-3 gap-2 text-xs'}>{option.columns.map((value,i)=><span className="min-w-0 whitespace-normal [overflow-wrap:anywhere]" key={i}>{value||'—'}</span>)}</span>:option.color?<code>{option.label}</code>:option.label}</span>{option.disabled&&<span className="text-xs">In use</span>}{headed?<span className="w-4 shrink-0" aria-hidden="true">{option.value===value&&<Check className="size-4"/>}</span>:option.value===value&&<Check className="size-4" aria-label="Selected"/>}</button>)}
        </div>
      </div>
      {!filtered.length&&<p role="status" className="px-2 py-3 text-sm text-muted-foreground">No results found</p>}
      {!actionsAtTop&&!!actions.length&&<div className="mt-1 border-t pt-1">{actions.map(action=><button key={action.label} type="button" disabled={action.disabled} className="w-full rounded px-2 py-2 text-left hover:bg-muted disabled:opacity-50" onClick={()=>{close();action.onClick()}}>{action.label}</button>)}</div>}
    </div>}
  </div>
}

