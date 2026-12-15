import test from 'node:test'
import assert from 'node:assert/strict'
import {createJourney,createContractMock,JourneyInputError,createRegistryVerifier,renderVerifiedComponent,compileService,fieldVisible} from '@fluidagentui/sdk'
import {service,contract} from '../example/service.js'

test('fresh review binds the edited payload and never submits at preparation',async()=>{
  const reviews=[],sent=[]
  const flow=createJourney(service,contract,async (endpoint,body,approval)=>{
    sent.push({body,approval})
    return createContractMock(contract)(endpoint,body)
  },async (endpoint,payload)=>String(reviews.push(payload)))
  await flow.advance({collector:'guest',name:'Sam'})
  flow.back()
  await flow.advance({collector:'self'})
  assert.equal(sent.length,0)
  await flow.advance({reviewAcknowledged:true})
  assert.equal(sent[0].approval.reviewToken,'2')
  assert.deepEqual(sent[0].body,reviews[1])
  assert.deepEqual(sent[0].body,{collector:'self'})
})

test('a conditional field has an actionable error and drafts are isolated',async()=>{
  const [first,second]=[1,2].map(()=>createJourney(service,contract,createContractMock(contract)))
  const [,name]=compileService(service,contract)[0].fields
  assert.equal(fieldVisible(name,{collector:'self'}),false)
  await assert.rejects(first.advance({collector:'guest'}),e=>e instanceof JourneyInputError&&e.fieldId==='name')
  await first.advance({collector:'guest',name:'Robin'})
  assert.deepEqual(second.fieldValues(),{})
  assert.equal(second.step.id,'details')
})

test('trusted adapter checks the registration pair and rejects unknown controls',()=>{
  const verifyMarkup=createRegistryVerifier([['submit','v1']],{nodeAttribute:'data-part',keyAttribute:'data-version'})
  const ok='<button data-part="submit" data-version="v1">Confirm</button>'
  const adapter={verifyMarkup,components:{confirm:()=>ok}}
  assert.equal(renderVerifiedComponent(adapter,'confirm'),ok)
  assert.throws(()=>verifyMarkup(ok.replace('v1','v2')))
  assert.throws(()=>verifyMarkup('<button>Confirm</button>'))
  assert.throws(()=>renderVerifiedComponent(adapter,'absent'))
})
