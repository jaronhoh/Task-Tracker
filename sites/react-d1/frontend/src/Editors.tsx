import { useRef, useState, useEffect, type ReactNode } from 'react'
import { X, Plus } from 'lucide-react'
import { SearchPicker, colorOption } from './SearchPicker'
import { ClockPicker } from './ClockPicker'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogHeader } from '@/components/ui/dialog'
import { api, createSaveQueue } from './lib/api'
import { ACTIVE, STATUSES, COLORS, formatTime, fromInput, toInput, epoch, type Task, type Customer, type Status } from './lib/model'

export function Modal({id,title,description,children,onClose,wide=true,returnId='newTaskBtn'}:{id:string;title:string;description:string;children:ReactNode;onClose:()=>void;wide?:boolean;returnId?:string}) {
  return <Dialog open onOpenChange={open=>{if(!open)onClose()}}><DialogContent id={id} showCloseButton={false} className={`max-h-[90dvh] overflow-y-auto ${wide?'sm:max-w-[800px]':'sm:max-w-lg'}`} onEscapeKeyDown={e=>{if(e.target instanceof HTMLElement&&e.target.closest('[data-popover-open="true"]'))e.preventDefault()}} onInteractOutside={e=>e.preventDefault()} onCloseAutoFocus={e=>{e.preventDefault();document.getElementById(returnId)?.focus()}}><DialogHeader><DialogTitle className="pr-8">{title}</DialogTitle><DialogDescription>{description}</DialogDescription></DialogHeader><Button className="icon-button absolute right-3 top-3" variant="ghost" size="icon" aria-label="Close" data-close={id} type="button" onClick={onClose}><X/></Button>{children}</DialogContent></Dialog>
}
export function ErrorText({id,error}:{id:string;error:string}) { return error?<p id={id} role="alert" className="form-error rounded-md p-3 text-sm">{error}</p>:null }
type Draft = {customerName:string;taskTitle:string;taskDescription:string;note:string;status:Status;trackerLink:string}
type Props = {task:Task|null;customers:Customer[];refresh:()=>Promise<void>;onClose:()=>void;notify:(message:string)=>void;onTime:(task:Task,status:Status)=>void}
export function TaskEditor({task,customers,refresh,onClose,notify,onTime}:Props) {
  const [draft,setDraft] = useState<Draft>({customerName:task?.customerName??'',taskTitle:task?.taskTitle??'',taskDescription:task?.taskDescription??'',note:task?.note??'',status:task?.status??'KIV',trackerLink:task?.trackerLink??''})
  const latest=useRef(task)
  useEffect(()=>{latest.current=task;if(task)setDraft(d=>({...d,status:task.status}))},[task?.status,task?.end])
  const [error,setError]=useState('')
  const [saving,setSaving]=useState(0)
  const [adding,setAdding]=useState(false)
  const [busy,setBusy]=useState(false)
  const queue=useRef(createSaveQueue())
  const scheduled=useRef<Record<string,string>>({})
  const currentDraft=useRef(draft);currentDraft.current=draft
  const change=(field:keyof Draft,value:string)=>setDraft(d=>({...d,[field]:value}))
  async function save(field:keyof Draft,value:string) {
    if(!task || value==='__add_customer__')return
    if(field==='trackerLink'&&value){try{const url=new URL(value);if(!['http:','https:'].includes(url.protocol)||!url.hostname||url.username||url.password)throw Error()}catch{setError('Tracker Link must be a valid HTTP or HTTPS URL without embedded credentials.');return}}
    if((field==='taskTitle'||field==='customerName')&&!value.trim()){setError(`${field==='taskTitle'?'Task Title':'Customer Name'} is required.`);return}
    const previous=scheduled.current[field] ?? String(latest.current?.[field]??'')
    if(previous===value)return
    scheduled.current[field]=value
    setSaving(n=>n+1)
    try {
      await queue.current.enqueue(async()=>{
        const updated=await api<Task>(`/api/tasks/${encodeURIComponent(task.taskId)}`,{method:'PATCH',body:JSON.stringify({[field]:value})})
        latest.current=updated
        await refresh()
      })
      setError('');notify(`${field==='status'?'Status':field} saved.`)
    } catch(e) {
      if(scheduled.current[field]===value)delete scheduled.current[field]
      setError(`Save failed: ${(e as Error).message} Your input has been kept; correct it or retry.`)
    } finally {setSaving(n=>n-1)}
  }
  async function close() {await queue.current.settled();onClose()}
  async function create(e:React.FormEvent) {
    e.preventDefault();if(task||busy)return;setBusy(true);setError('')
    try{const url=draft.trackerLink.trim()?new URL(draft.trackerLink):null;if(url&&(!['http:','https:'].includes(url.protocol)||!url.hostname||url.username||url.password))throw Error('Tracker Link must be a valid HTTP or HTTPS URL without embedded credentials.');const t=await api<Task>('/api/tasks',{method:'POST',body:JSON.stringify({...draft,trackerLink:url?.href??null,taskDescription:draft.taskDescription||null,note:draft.note||null})});await refresh();notify(`Created ${t.taskId}.`);onClose()}catch(e){setError((e as Error).message)}finally{setBusy(false)}
  }
  return <Modal id="taskDialog" title={task?`Edit Task · ${task.taskId}`:'New Task'} description={task?'Edit fields and leave a field to save automatically.':'Create a task to track your work.'} onClose={()=>void close()} returnId={task?'editTaskBtn':'newTaskBtn'}>
    <form id="taskForm" onSubmit={create} className="grid gap-5"><input id="taskId" type="hidden" value={task?.taskId??''}/><div className="grid gap-5 sm:grid-cols-2">
      <label>Customer Name *<CustomerPicker id="customerName" value={draft.customerName} customers={customers} onChange={value=>{if(value==='__add_customer__')setAdding(true);else{change('customerName',value);void save('customerName',value)}}}/></label>
      <label>Task Title *<Input id="taskTitle" required maxLength={100} value={draft.taskTitle} onChange={e=>change('taskTitle',e.target.value)} onBlur={e=>void save('taskTitle',e.target.value)}/></label>
      <label className="sm:col-span-2">Task Description<Input id="taskDescription" maxLength={255} value={draft.taskDescription} onChange={e=>change('taskDescription',e.target.value)} onBlur={e=>void save('taskDescription',e.target.value)}/></label>
      <label className="sm:col-span-2">Note<Textarea id="taskNote" rows={4} maxLength={1000} value={draft.note} onChange={e=>change('note',e.target.value)} onBlur={e=>void save('note',e.target.value)}/></label>
      <label className="sm:col-span-2">Tracker Link<Input id="trackerLink" type="url" inputMode="url" maxLength={2048} placeholder="https://…" value={draft.trackerLink} onChange={e=>change('trackerLink',e.target.value)} onBlur={e=>void save('trackerLink',e.target.value)}/></label>
      <div className="sm:col-span-2 grid gap-4 sm:grid-cols-3" data-testid="task-lifecycle-row">
      <label>Status<SearchPicker id="taskStatus" label="Status" value={draft.status} options={STATUSES.map(s=>({value:s,label:s}))} onChange={selected=>{const value=selected as Status;if(task&&ACTIVE.has(latest.current!.status)&&!ACTIVE.has(value)){if(window.confirm('This Task has no End time. To close or delete it, confirm and enter End in the next dialog. No changes will be saved until you click Save Time.'))onTime(latest.current!,value)}else{change('status',value);void save('status',value)}}}/></label>
      <label>Created<Input id="taskCreated" readOnly value={formatTime(latest.current?.created??new Date().toISOString())}/></label><label>End<Input id="taskEnd" readOnly value={formatTime(latest.current?.end??null)}/></label>
      </div></div><ErrorText id="taskDialogError" error={error}/>{error&&task&&<Button type="button" variant="outline" disabled={saving>0} onClick={()=>{for(const f of Object.keys(draft) as (keyof Draft)[])void save(f,currentDraft.current[f])}}>Retry saving changes</Button>}
      {!task?<div id="taskDialogFooter" className="flex justify-end gap-2"><Button type="button" variant="outline" data-close="taskDialog" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>{busy?'Creating…':'Create Task'}</Button></div>:<p id="autoSaveHint" role="status" className="text-sm text-muted-foreground">{saving?'Saving…':'Editable fields save automatically when you leave a field.'}</p>}
    </form>
    {adding&&<AddCustomer refresh={refresh} onClose={()=>setAdding(false)} onAdded={name=>{change('customerName',name);setAdding(false);void save('customerName',name)}}/>}
  </Modal>
}
function CustomerPicker({id,value,customers,onChange,disabled=false}:{id:string;value:string;customers:Customer[];onChange:(value:string)=>void;disabled?:boolean}) {
  return <SearchPicker id={id} label="Customer Name" listLabel="Customers" value={value} options={customers.map(c=>({value:c.name,label:c.name,color:c.color}))} onChange={onChange} disabled={disabled} placeholder="Select Customer…" actions={[{label:'＋ Add Customer',disabled:customers.length>=16,onClick:()=>onChange('__add_customer__')}]}/>
}
function AddCustomer({refresh,onClose,onAdded}:{refresh:()=>Promise<void>;onClose:()=>void;onAdded:(name:string)=>void}) {
  const [name,setName]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false)
  return <Modal id="customerDialog" title="Add Customer" description="A unique available color is assigned automatically." onClose={onClose} wide={false} returnId="customerName"><form id="customerForm" className="grid gap-4" onSubmit={async e=>{e.preventDefault();if(busy)return;setBusy(true);try{const c=await api<Customer>('/api/customers',{method:'POST',body:JSON.stringify({name})});await refresh();onAdded(c.name)}catch(e){setError((e as Error).message)}finally{setBusy(false)}}}><label>Customer Name *<Input id="newCustomerName" required maxLength={100} value={name} onChange={e=>setName(e.target.value)}/></label><ErrorText id="customerDialogError" error={error}/><div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>Add Customer</Button></div></form></Modal>
}
export function CustomerManager({customers,refresh,onClose,notify}:{customers:Customer[];refresh:()=>Promise<void>;onClose:()=>void;notify:(s:string)=>void}) {
  const [error,setError]=useState(''),[adding,setAdding]=useState(false)
  const available=COLORS.filter(color=>!customers.some(c=>c.color.toUpperCase()===color))
  return <Modal id="manageCustomersDialog" title="Manage Customers" description="Names and colors are shared by all Tasks. Each color belongs to one Customer. Changes save automatically." onClose={onClose} returnId="manageCustomersBtn"><ErrorText id="manageCustomersError" error={error}/><div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted-foreground">{customers.length} of 16 customers</p><Button type="button" id="manageAddCustomerBtn" disabled={!available.length} onClick={()=>{setAdding(v=>!v);setError('')}}><Plus/>Add Customer</Button></div>{adding&&available.length>0&&<ManagedAddCustomer available={available} onCancel={()=>setAdding(false)} onCreate={async(name,color)=>{const c=await api<Customer>('/api/customers',{method:'POST',body:JSON.stringify({name,color})});await refresh();setAdding(false);setError('');notify(`Customer ${c.name} added.`)}} onError={e=>setError(e)}/>}<div id="customerManagementList" className="grid gap-4">{customers.map(c=><CustomerRow key={c.name} customer={c} customers={customers} save={async(body,color)=>{await api(`/api/customers/${encodeURIComponent(c.name)}${color?'/color':''}`,{method:'PATCH',body:JSON.stringify(body)});await refresh();setError('');notify('Customer saved; linked Tasks updated.')}} remove={async()=>{await api(`/api/customers/${encodeURIComponent(c.name)}`,{method:'DELETE'});await refresh();setError('');notify('Customer deleted.')}} error={e=>setError(e)}/>)}</div><div className="flex justify-end"><Button data-close="manageCustomersDialog" onClick={onClose}>Done</Button></div></Modal>
}
function ManagedAddCustomer({available,onCancel,onCreate,onError}:{available:string[];onCancel:()=>void;onCreate:(name:string,color:string)=>Promise<void>;onError:(e:string)=>void}) {
  const [name,setName]=useState(''),[color,setColor]=useState(available[0]??''),[busy,setBusy]=useState(false)
  return <form className="managed-customer-add grid gap-3 rounded-lg border bg-muted/30 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(180px,auto)_auto]" aria-label="Add Customer" onSubmit={async e=>{e.preventDefault();if(busy)return;setBusy(true);try{await onCreate(name,color)}catch(e){onError((e as Error).message)}finally{setBusy(false)}}}><label>Customer Name *<Input id="manageNewCustomerName" required maxLength={100} value={name} disabled={busy} onChange={e=>setName(e.target.value)}/></label><label>Customer Color *<AddColorPicker available={available} value={color} onChange={setColor} disabled={busy}/></label><div className="flex items-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={onCancel}>Cancel</Button><Button type="submit" disabled={busy||!color}>{busy?'Adding…':'Add Customer'}</Button></div></form>
}
function AddColorPicker({available,value,onChange,disabled}:{available:string[];value:string;onChange:(v:string)=>void;disabled:boolean}) {
  return <SearchPicker label="Customer Color" listLabel="Available customer colors" value={value} options={available.map(c=>colorOption(c))} onChange={onChange} disabled={disabled}/>
}
function ColorPicker({customer,customers,busy,onChange}:{customer:Customer;customers:Customer[];busy:boolean;onChange:(color:string)=>void}) {
  return <SearchPicker label={`Customer Color for ${customer.name}`} listLabel={`Colors for ${customer.name}`} value={customer.color.toUpperCase()} options={COLORS.map(c=>({...colorOption(c),disabled:customers.some(other=>other.name!==customer.name&&other.color.toUpperCase()===c)}))} disabled={busy} onChange={onChange}/>
}
function CustomerRow({customer,customers,save,remove,error}:{customer:Customer;customers:Customer[];save:(body:object,color?:boolean)=>Promise<void>;remove:()=>Promise<void>;error:(s:string)=>void}) {
  const [name,setName]=useState(customer.name),[busy,setBusy]=useState(false)
  return <div className="customer-management-row grid items-end gap-3 border-b pb-4 md:grid-cols-[minmax(0,1fr)_minmax(180px,auto)_auto]"><label>Customer Name<Input className="customer-name-editor" value={name} maxLength={100} disabled={busy} onChange={e=>setName(e.target.value)} onBlur={async()=>{if(name===customer.name)return;setBusy(true);try{await save({name})}catch(e){error((e as Error).message)}finally{setBusy(false)}}}/></label><label>Customer Color<ColorPicker customer={customer} customers={customers} busy={busy} onChange={async color=>{setBusy(true);try{await save({color},true)}catch(e){error((e as Error).message)}finally{setBusy(false)}}}/><span aria-hidden="true" className="sr-only">Color choices show each hex color; current color {customer.color.toUpperCase()}.</span></label><Button type="button" variant="outline" className="md:mb-px" disabled={busy} aria-label={`Delete ${customer.name}`} onClick={()=>{if(!window.confirm(`Delete customer “${customer.name}” only if no Tasks reference it?`))return;setBusy(true);void remove().catch(e=>error((e as Error).message)).finally(()=>setBusy(false))}}>Delete</Button></div>
}
export function TimeEditor({task,special,refresh,onClose,notify}:{task:Task;special?:Status;refresh:()=>Promise<void>;onClose:()=>void;notify:(s:string)=>void}) {
  const [created,setCreated]=useState(toInput(task.created)),[end,setEnd]=useState(special?'':toInput(task.end)),[status,setStatus]=useState<Status>(special??task.status),[error,setError]=useState(''),[busy,setBusy]=useState(false)
  const datePart=(value:string)=>value.split('T')[0]??''
  const timePart=(value:string)=>value.split('T')[1]??''
  const validDateTime=(value:string)=>/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)
  function updateDate(value:string, current:string, setter:(value:string)=>void){setter(value+'T'+timePart(current))}
  function updateClock(value:string, current:string, setter:(value:string)=>void){setter(datePart(current)+'T'+value)}
  async function saveTime(e:React.FormEvent) {
    e.preventDefault()
    if(busy)return
    if(!special&&!validDateTime(created)){setError('Created requires a valid date and time.');return}
    const start=special?task.created:fromInput(created)!
    let finish=validDateTime(end)?fromInput(end):null
    if(ACTIVE.has(status)&&!ACTIVE.has(task.status))finish=null
    if(special&&ACTIVE.has(status)){setError('Choose Closed or Deleted to complete this confirmation flow.');return}
    if(ACTIVE.has(status)&&finish){setError('You entered End for an Active Task. Choose Closed or Deleted before saving.');return}
    if(!ACTIVE.has(status)&&!finish){setError('Closed and Deleted Tasks require an End date and time.');return}
    if(finish&&epoch(finish)<epoch(start)){setError('End cannot be earlier than Created.');return}
    setBusy(true)
    try {
      await api(`/api/tasks/${encodeURIComponent(task.taskId)}/time`,{method:'PATCH',body:JSON.stringify(special?{end:finish,status}:{created:start,end:finish,status})})
      await refresh();notify(`Time saved for ${task.taskId}.`);onClose()
    } catch(e) {setError((e as Error).message)} finally {setBusy(false)}
  }
  return <Modal id="timeDialog" title={special==='Deleted'?'Delete Task':special?'Close Task':'Edit Time'} description="Malaysia Time · UTC+08:00. Choose a date and a time (with selectable AM/PM). Changes save together only after Save Time." wide={false} onClose={onClose} returnId={special?'taskStatus':'editTimeBtn'}>
    <form id="timeForm" className="grid gap-4" onSubmit={e=>void saveTime(e)}>
      <p id="timeTaskLabel" className="text-sm text-muted-foreground">{task.taskId} · {task.taskTitle}</p>
      <fieldset className="grid gap-2" disabled={!!special}>
        <legend className="mb-2 text-sm font-medium">Created</legend>
        <div className="grid gap-2 grid-cols-2">
          <label>Date<Input id="timeCreatedDate" type="date" required={!special} value={datePart(created)} onChange={e=>updateDate(e.target.value,created,setCreated)}/></label>
          <div><p className="mb-2 text-sm font-medium">Time</p><ClockPicker id="timeCreatedClock" label="Created Time" value={timePart(created)} onChange={value=>updateClock(value,created,setCreated)} disabled={!!special}/></div>
        </div>
      </fieldset>
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium">End</legend>
        <div className="grid gap-2 grid-cols-2">
          <label>Date<Input id="timeEndDate" type="date" required={!ACTIVE.has(status)} value={datePart(end)} onChange={e=>updateDate(e.target.value,end,setEnd)}/></label>
          <div><p className="mb-2 text-sm font-medium">Time</p><ClockPicker id="timeEndClock" label="End Time" value={timePart(end)} onChange={value=>updateClock(value,end,setEnd)}/></div>
        </div>
      </fieldset>
      <label>Status<SearchPicker id="timeStatus" label="Status" value={status} options={STATUSES.map(s=>({value:s,label:s}))} onChange={value=>setStatus(value as Status)}/></label>
      <ErrorText id="timeDialogError" error={error}/>
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" data-close="timeDialog" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>Save Time</Button></div>
    </form>
  </Modal>
}
