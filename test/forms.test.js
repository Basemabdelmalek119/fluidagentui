import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createMobileSession} from '@fluidagentui/sdk/mobile'
import {contract,service} from '../example/service.js'

const rows={kind:'rows',id:'books',label:'Books',min:1,max:3,unique:['code'],
  columns:[{id:'code',label:'Code',type:'text',min_length:2,max_length:8}]}
function start(fields,submit=async()=>{throw Error('No submit')}){
 const session=createMobileSession({contract,submit,service:{...service,steps:[
  {...service.steps[0],fields},...service.steps.slice(1)]}})
 session.setActive(true)
 return session
}
test('repeated entries reject duplicates and unknown columns, preserve edits, and omit local keys on dispatch',async()=>{
 let sent
 const s=start([rows],async(_,body)=>{sent=body;return {reference:'demo'}})
 const first={key:'a',data:{code:'A1'}}
 for(const bad of [first,{key:'b',data:{code:'a1'}},{key:'x',data:{code:'ok',other:'bad'}}]){
  s.change('books',[first,bad]);assert.equal(await s.advance(),false)
  assert.equal(s.getSnapshot().error.fieldId,'books')
 }
 s.change('books',[first]); first.data.code='XX'
 assert(await s.advance());assert.equal(s.getSnapshot().review[0].value,'A1')
 assert(s.back());assert.equal(s.getSnapshot().values.books[0].data.code,'A1')
 assert(await s.advance());s.acknowledge(true);assert(await s.advance())
 assert.deepEqual(sent,{books:[{code:'A1'}]})
})
test('a hidden calendar condition clears its invalid draft and does not block review',async()=>{
 const s=start([service.steps[0].fields[0],{kind:'text',id:'day',label:'Date',required:true,
   when:{field:'collector',in:['guest']},calendar:{min:'2026-02-01'}}])
 s.change('collector','guest');s.change('day','2026-02-29')
 assert.equal(await s.advance(),false)
 s.change('collector','self')
 assert.deepEqual(s.getSnapshot().values,{collector:'self'})
 assert(await s.advance());assert.equal(s.getSnapshot().review.length,1)
})
test('exclusive multi-selection and conditional text remain consistent on edit',async()=>{
 const s=start([{kind:'checklist',id:'needs',label:'Needs',values:[['other','Other'],['none','None']],
   itemType:'string',min:1,max:2,exclusive:'none'},
   {id:'detail',kind:'text',label:'Detail',required:true,when:{field:'needs',contains:'other'}}])
 s.change('needs',['none','other']);assert.equal(await s.advance(),false)
 s.change('needs',['other']);assert.equal(await s.advance(),false)
 s.change('detail','Help');assert(await s.advance());assert(s.back())
 s.change('needs',['none']);assert(await s.advance())
 assert.deepEqual(s.getSnapshot().review,[{label:'Needs',value:'None'}])
})
test('invalid row definitions fail before opening the task',()=>{
 assert.throws(()=>start([{...rows,min:4}]),/invalid row schema/)
})
test('checklist guidance distinguishes a single choice, an exact count and a range',async()=>{
  for (const [min,max,hint] of [[1,1,'exactly 1 option'],[2,2,'exactly 2 different options'],[1,2,'1 to 2 different options']]) {
    const session=start([{kind:'checklist',id:'formats',label:'Formats',required:true,
      min,max,itemType:'string',values:[['a','Audio'],['b','Text']]}])
    assert.equal(await session.advance(),false)
    assert.equal(session.getSnapshot().error.message,'Formats: select '+hint+'.')
    session.change('formats',min===1?['b']:['a','b'])
    assert(await session.advance())
  }
})
