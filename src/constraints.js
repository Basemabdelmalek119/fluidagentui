// Conditions are data only. Reject unknown operations and references at bind time.
export function bindConstraints(rules,records,fields) {
 const get=id=>{
   const field=fields.find(f=>f.id===id)
   if(!field)throw Error('Unbound constraint field '+id)
   return field
 }
 return rules.map(rule=>{
   if(!Array.isArray(rule)||rule.some(x=>typeof x!=='string'||!x.trim()))throw Error('Invalid condition')
   const [op,key,arg,field,value]=rule
   if(op==='distinct'||op==='distinctFold'){
     if(rule.length!==3||key===arg)throw Error('Invalid distinct fields')
     return {op,key,arg,label:get(key).label,other:get(arg).label}
   }
   if(op==='deny'||op==='require'){
     if(rule.length!==5||!get(field).values?.some(([id])=>id===value))throw Error('Unknown option')
   }else if(op==='member'){
     if(rule.length!==3||!get(arg).values)throw Error('Expected a choice')
   }else if(op!=='allow'||rule.length<3)throw Error('Unsupported condition')
   const facts=Object.fromEntries(records.map(({id,attributes})=>{
     if(!Object.hasOwn(attributes,key)||typeof attributes[key]!=='string')throw Error('Missing fact '+key)
     return [id,attributes[key]]
   }))
   return {op,key,arg,field,value,facts,allowed:rule.slice(2),label:op==='allow'?null:get(op==='member'?arg:field).label}
 })
}
export function checkConstraints(field,values){
 for(const r of field.constraints??[]){
   if(r.op==='distinct'||r.op==='distinctFold'){
     const normalize=s=>r.op==='distinctFold'?s.toLowerCase():s
     if(normalize(values[r.key])===normalize(values[r.arg]))return [r.key,r.label+' cannot match '+r.other+'.']
     continue
   }
   const fact=r.facts[values[field.id]]
   if(!fact||r.op==='allow'&&!r.allowed.includes(fact))return [field.id,field.label+' is unavailable ('+(fact||'missing data')+'). Choose another entry.']
   if(r.op==='member'&&!fact.split(',').map(s=>s.trim()).includes(values[r.arg]))return [r.arg,'Choose a supported '+r.label.toLowerCase()+' for this entry.']
   if((r.op==='require'||r.op==='deny')&&fact===r.arg&&((values[r.field]===r.value)===(r.op==='deny')))return [r.field,r.label+' is incompatible with this entry. Select a different option.']
 }
}
