import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createJourney,createContractMock,validateContractRequest} from '@fluidagentui/sdk'
import {service,contract} from '../example/service.js'

test('requires conditional text, clears stale data and requires explicit confirmation',async()=>{
  const calls=[]
  const mock=createContractMock(contract)
  const flow=createJourney(service,contract,async(endpoint,body,approval)=>{
    calls.push({body,approval})
    return mock(endpoint,body)
  })
  await assert.rejects(flow.advance({collector:'guest'}))
  await flow.advance({collector:'guest',name:'Alex'})
  assert.equal(flow.review[1].value,'Alex')
  flow.back()
  assert.equal(flow.fieldValues().name,'Alex')
  await flow.advance({collector:'self',name:'Alex'})
  await assert.rejects(flow.advance({}))
  assert.equal(calls.length,0)
  await Promise.all([flow.advance({reviewAcknowledged:true}),flow.advance({reviewAcknowledged:true})])
  assert.equal(calls.length,1)
  assert.deepEqual(calls[0].body,{collector:'self'})
  assert.equal(calls[0].approval.confirmed,true)
  assert.equal(flow.receipt.status,201)
})
test('rejects unconfigured endpoints and unknown payload fields',()=>{
  assert.throws(()=>createJourney(service,{paths:{}},()=>{}))
  assert.throws(()=>validateContractRequest(contract,service.steps[1].endpoint,{collector:'self',extra:1}))
})
test('host denial preserves the review and produces no receipt',async()=>{
  const flow=createJourney(service,contract,async()=>{throw Error('Denied')})
  await flow.advance({collector:'self'})
  await assert.rejects(flow.advance({reviewAcknowledged:true}),/Denied/)
  assert.equal(flow.step.id,'review')
  assert.equal(flow.receipt,undefined)
})
