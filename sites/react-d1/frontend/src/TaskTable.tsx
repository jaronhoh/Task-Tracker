import React, { useMemo, useState, useEffect } from 'react'
import { useReactTable, getCoreRowModel, getSortedRowModel, getPaginationRowModel, flexRender, type ColumnDef, type SortingState } from '@tanstack/react-table'
import { ArrowUpDown, ChevronLeft, ChevronRight, ChevronDown, ExternalLink } from 'lucide-react'
import { Table, TableHeader, TableHead, TableBody, TableRow, TableCell } from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { SearchPicker } from './SearchPicker'
import { customerSummary } from './lib/customer-summary'
import { FIELDS, HEADERS, STATUSES, formatTime, type Task, type Customer, type Group, type View } from './lib/model'

export function TaskTable({tasks, groups, view, customers, selected, onSelect, onEdit, onOrdered}: {tasks: Task[]; groups: Group[]; view: View; customers: Customer[]; selected: string | null; onSelect: (id:string) => void; onEdit: (t:Task) => void; onOrdered:(tasks: Task[])=>void}) {
  const [sorting,setSorting] = useState<SortingState>([{id:'taskId',desc:false}])
  const [pagination,setPagination] = useState({pageIndex:0,pageSize:25})
  const columns = useMemo<ColumnDef<Task>[]>(() => FIELDS.map((field,i) => ({id:field,accessorFn:t=>t[field] ?? '',header:HEADERS[i],sortingFn:(a,b,id)=>String(a.getValue(id)).localeCompare(String(b.getValue(id)),undefined,{numeric:true,sensitivity:'base'}),cell:({row}) => {
    const t=row.original
    if(field==='customerName')return <span className="inline-flex items-center gap-2"><span className="color-dot" style={{background:customers.find(c=>c.name===t.customerName)?.color}}/>{t.customerName}</span>
    if(field==='status')return <Badge variant="outline" className={`status-pill ${['wip','pending','kiv','closed','deleted'][STATUSES.indexOf(t.status)]}`}>{t.status}</Badge>
    if(field==='created'||field==='end')return <span className="text-xs text-muted-foreground whitespace-nowrap">{formatTime(t[field])}</span>
    return <span className={field==='taskId'?'font-mono text-xs text-muted-foreground':'whitespace-normal break-words'}>{t[field]}</span>
  }})),[customers])
  const table=useReactTable({data:tasks,columns,state:{sorting,pagination},onSortingChange:setSorting,onPaginationChange:setPagination,getCoreRowModel:getCoreRowModel(),getSortedRowModel:getSortedRowModel(),getPaginationRowModel:getPaginationRowModel(),autoResetPageIndex:true})
  useEffect(()=>{setPagination(p=>({...p,pageIndex:0}))},[view,tasks])
  useEffect(()=>{onOrdered(table.getPrePaginationRowModel().rows.map(r=>r.original))},[tasks,sorting,onOrdered,table])
  function taskRow(t:Task) {
    const row=table.getCoreRowModel().rows.find(r=>r.original.taskId===t.taskId)!
    return <TableRow key={t.taskId} data-task-id={t.taskId} className={`cursor-pointer ${selected===t.taskId?'selected-row':''}`} aria-selected={selected===t.taskId} tabIndex={0} onClick={()=>onSelect(t.taskId)} onDoubleClick={()=>onEdit(t)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();onSelect(t.taskId);onEdit(t)}else if(e.key===' '){e.preventDefault();onSelect(t.taskId)}}}>{row.getVisibleCells().map(c=><TableCell className="max-w-64 py-4" key={c.id}>{flexRender(c.column.columnDef.cell,c.getContext())}</TableCell>)}<TableCell className="py-4 whitespace-nowrap" data-time-spent={t.taskId}>{((t.timeSpentMinutes??0)/60).toFixed(2)}h</TableCell><TableCell className="py-4">{t.trackerLink?<a href={t.trackerLink} target="_blank" rel="noopener noreferrer" aria-label={`Open Tracker Link for ${t.taskId}`} title="Open Tracker Link" onClick={e=>e.stopPropagation()}><ExternalLink className="size-4 text-primary"/></a>:<span aria-label="No Tracker Link" className="text-muted-foreground">—</span>}</TableCell></TableRow>
  }
  return <div className="task-table-shell rounded-xl border bg-card overflow-visible"><Table id="tasksTable" className="min-w-[1160px]"><TableHeader><TableRow>{table.getHeaderGroups()[0].headers.map(h=><TableHead key={h.id} className="bg-muted/40" aria-sort={(view==='all'||view==='deleted')&&h.column.getIsSorted()?(h.column.getIsSorted()==='asc'?'ascending':'descending'):'none'} onClick={(view==='all'||view==='deleted')?h.column.getToggleSortingHandler():undefined}>{(view==='all'||view==='deleted')?<button className="flex items-center gap-1 whitespace-nowrap py-3" type="button">{String(h.column.columnDef.header)}<ArrowUpDown className="size-3 opacity-40"/></button>:String(h.column.columnDef.header)}</TableHead>)}<TableHead className="bg-muted/40">Time Spent</TableHead><TableHead className="bg-muted/40" aria-label="Tracker Link">Tracker</TableHead></TableRow></TableHeader><TableBody>{(view==='all'||view==='deleted')?(table.getRowModel().rows.length?table.getRowModel().rows.map(r=>taskRow(r.original)):<TableRow><TableCell colSpan={10} className="text-center py-12 text-muted-foreground">No results found</TableCell></TableRow>):groups.map(([label,items])=><GroupRows key={`${view}:${label}:${items.length>0}`} label={label} items={items} weekly={view==='weekly'} customers={customers} render={taskRow}/>)}</TableBody></Table>
    {(view==='all'||view==='deleted')&&<div className="flex flex-wrap items-center justify-between gap-4 p-4 border-t text-sm text-muted-foreground"><span>{tasks.length} records · Page {Math.min(pagination.pageIndex+1,Math.max(1,table.getPageCount()))} of {Math.max(1,table.getPageCount())}</span><div className="flex items-center gap-2"><label className="sr-only" htmlFor="pageSize">Rows per page</label><SearchPicker up id="pageSize" label="Rows per page" value={String(pagination.pageSize)} options={[25,50,100].map(n=>({value:String(n),label:String(n)}))} onChange={value=>table.setPageSize(+value)}/><Button variant="outline" size="icon" aria-label="Previous page" disabled={!table.getCanPreviousPage()} onClick={()=>table.previousPage()}><ChevronLeft/></Button><Button variant="outline" size="icon" aria-label="Next page" disabled={!table.getCanNextPage()} onClick={()=>table.nextPage()}><ChevronRight/></Button></div></div>}
  </div>
}
function GroupRows({label,items,weekly,customers,render}:{label:string;items:Task[];weekly:boolean;customers:Customer[];render:(t:Task)=>React.ReactNode}) {
  const [expanded,setExpanded]=useState(items.length>0)
  const summary=useMemo(()=>customerSummary(items,customers),[items,customers])
  return <><TableRow className={`status-group-row ${weekly?'weekly-group-row':''} hover:bg-transparent`}><TableCell colSpan={10} className="bg-muted/50 py-3 font-semibold text-xs uppercase tracking-wider">
    <div className="group-header">
      <button type="button" className="group-toggle" aria-label={`${label}: ${items.length} tasks`} aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}><ChevronDown aria-hidden="true" className={`size-4 shrink-0 transition-transform ${expanded?'':'-rotate-90'}`}/><span>{label}</span><Badge variant="outline" className={`group-count-badge group-count-${label.toLowerCase().replace(/\s+/g,'-')}`} aria-label={`${label}: ${items.length} tasks`}>{items.length}</Badge></button>
      {summary.length>0&&<div className="customer-summary" role="region" aria-label={`${label} customer task counts; scroll horizontally for more`} tabIndex={0}>{summary.map(({name,count,color})=><Badge key={name} variant="outline" className="customer-count-badge" data-customer={name} data-count={count}><span className="color-dot" style={{background:color??'var(--muted-foreground)'}} aria-hidden="true"/>{name}<span aria-hidden="true" className="mx-1">|</span><span>{count}</span></Badge>)}</div>}
    </div>
  </TableCell></TableRow>{expanded&&(items.length?items.map(render):<TableRow className="weekly-empty-row"><TableCell colSpan={10} className="py-8 text-center text-muted-foreground">No results found</TableCell></TableRow>)}</>
}

