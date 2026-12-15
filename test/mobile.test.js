import test from 'node:test'
import assert from 'node:assert/strict'
import {createMobileSession} from '@fluidagentui/sdk/mobile'
import {createContractMock} from '@fluidagentui/sdk'
import {service,contract} from '../example/service.js'

const mock=createContractMock(contract)
const make=(submit=mock, spec=service)=>createMobileSession({service:spec,contract,submit})
test('only an active session can advance and approval expires on blur',async()=>{
  const calls=[]
  const session=make((...args)=>{calls.push(args);return mock(...args)})
  const {getSnapshot:read,advance,change,setActive,back,acknowledge}=session
  assert.equal(await advance(),false)
  setActive(true)
  assert.equal(change('name','Hidden'),false)
  change('collector','guest')
  assert.equal(await advance(),false)
  assert.equal(read().error.fieldId,'name')
  change('name','Alex')
  setActive(false)
  assert.equal(change('name','stale'),false)
  setActive(true)
  assert.equal(read().values.name,'Alex')
  assert(await advance())
  acknowledge(true)
  setActive(false)
  setActive(true)
  assert.equal(read().checked,false)
  assert.equal(await advance(),false)
  assert.equal(calls.length,0)
  assert(back())
  assert.equal(read().values.name,'Alex')
  change('collector','self')
  assert(!('name' in read().values))
  assert(await advance())
  assert.equal(read().review.length,1)
  acknowledge(true)
  assert(await advance())
  assert.deepEqual(calls[0][1],{collector:'self'})
  assert.equal(read().receipt.reference,'LIB-DEMO-007')
  assert.equal(back(),false)
  assert.equal(await advance(),false)
  assert.equal(calls.length,1)
})
test('pending and failed operations never replay on resume or double tap',async()=>{
  let reject,calls=0
  const s=make((...args)=>++calls===1 ? new Promise((_,fail)=>{reject=fail}) : mock(...args))
  s.setActive(true)
  s.change('collector','self')
  await s.advance()
  s.acknowledge(true)
  const result=s.advance()
  assert.equal(s.back(),false)
  assert.equal(await s.advance(),false)
  s.setActive(false)
  reject(new Error('sensitive internal detail'))
  assert.equal(await result,false)
  s.setActive(true)
  assert.doesNotMatch(s.getSnapshot().error.message,/sensitive/)
  assert.equal(s.getSnapshot().review[0].value,'I will')
  assert.equal(await s.advance(),false)
  assert.equal(calls,1)
  s.acknowledge(true)
  assert(await s.advance())
  assert.equal(calls,2)
})
test('multi-step drafts survive navigation and sessions remain isolated',async()=>{
  const extra={id:'items',title:'Extras',source:'B',pattern:'form',fields:[
    {kind:'checklist',id:'extras',label:'Extras',itemType:'string',values:[['pen','Pen'],['pad','Pad']],min:1,max:2,local:true}]}
  const s=make(mock,{...service,steps:[service.steps[0],extra,...service.steps.slice(1)]})
  let count=0
  const off=s.subscribe(()=>count++)
  s.setActive(true)
  s.change('collector','self')
  assert(await s.advance())
  const input=['pen']
  s.change('extras',input)
  input.push('pad')
  assert(s.back())
  assert(await s.advance())
  assert.deepEqual(s.getSnapshot().values.extras,['pen'])
  assert(await s.advance())
  assert.equal(s.getSnapshot().review[1].value,'Pen')
  assert.deepEqual(make().getSnapshot().values,{collector:''})
  off()
  const before=count
  s.acknowledge(true)
  assert(await s.advance())
  assert.equal(count,before)
})
test('mobile session refuses a write before review',()=>{
  const steps=structuredClone(service.steps)
  steps[0].endpoint=steps[1].endpoint
  assert.throws(()=>make(mock,{...service,steps}),/single final review/)
})
