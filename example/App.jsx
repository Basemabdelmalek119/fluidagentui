import React,{useRef,useState,useLayoutEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {createJourney,createContractMock,fieldVisible} from '@fluidagentui/sdk'
import {service,contract} from './service.js'
import './style.css'

function Pickup({reset}) {
  // A local teaching example. A real submission needs server-side authorization.
  const [flow]=useState(()=>createJourney(service,contract,createContractMock(contract)))
  const [values,setValues]=useState({})
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const lock=useRef(false),heading=useRef(null)
  const step=flow.step
  const title=step.title
  useLayoutEffect(()=>{heading.current.focus()},[step])
  function update(id,value){
    setError('')
    setValues(previous=>{
      const draft={...previous,[id]:value}
      for(const f of step.fields)if(!fieldVisible(f,draft))delete draft[f.id]
      return draft
    })
  }
  async function advance(event){
    event.preventDefault()
    if(lock.current)return
    lock.current=true
    setBusy(true)
    try{
      await flow.advance(values)
      setValues({})
      setError('')
    }catch(e){setError(e.message)}
    finally{lock.current=false;setBusy(false)}
  }
  function edit(){
    flow.back()
    setValues(flow.fieldValues())
    setError('')
  }
  return <>
    <div className="progress" aria-hidden="true">{service.steps.map(s=><i key={s.id} className={s.id===step.id?'here':''}/>)}</div>
    <h1 tabIndex={-1} ref={heading}>{title}</h1>
    {flow.receipt?<><p role="status">Mock reference <strong>{flow.receipt.reference}</strong></p><button onClick={reset}>Start again</button></>:
      <form onSubmit={advance}>
        {step.fields.filter(f=>fieldVisible(f,values)).map(f=>f.kind==='choice'?
          <fieldset key={f.id}><legend>{f.label}</legend>{f.values.map(([id,caption])=>
            <label className="option" key={id}><input type="radio" name={f.id} checked={values[f.id]===id}
              onChange={()=>update(f.id,id)} required={f.required}/>{caption}</label>)}</fieldset>:
          <label key={f.id}>{f.label}<input type="text" value={values[f.id]??''} name={f.id}
            maxLength={f.maxLength} required={f.required} onChange={e=>update(f.id,e.target.value)}/></label>)}
        {step.pattern==='review'&&<>
          <dl>{flow.review.map(row=><div key={row.label}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}</dl>
          <label><input type="checkbox" required checked={!!values.reviewAcknowledged}
            onChange={e=>update('reviewAcknowledged',e.target.checked)}/>{service.reviewAcknowledgement}</label>
        </>}
        {error&&<p role="alert">{error}</p>}
        <div className="actions">
          {step.pattern==='review'&&<button type="button" disabled={busy} className="back" onClick={edit}>Back</button>}
          <button disabled={busy} type="submit">{step.pattern==='review'?'Confirm pickup':'Review pickup'}</button>
        </div>
      </form>}
  </>
}
function App(){
  const [key,setKey]=useState(0)
  return <><header><span>Fluid Agent UI</span> Community</header>
    <section><small>Library pickup</small><Pickup key={key} reset={()=>setKey(key+1)}/></section>
    <footer>React example · Simulated service · Use fictional names</footer></>
}
createRoot(document.getElementById('app')).render(<App/>)
