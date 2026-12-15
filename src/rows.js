export function validateRows(f,rows){
 if(!Array.isArray(rows)||rows.length<f.min||rows.length>f.max)return {error:'Add '+f.min+' to '+f.max+' entries.'}
 const ids=new Set(), clean=[]
 for(const [i,row] of rows.entries()){
  const fail=m=>({error:'Entry '+(i+1)+': '+m})
  if(!row||typeof row.key!=='string'||!row.key||ids.has(row.key)||!row.data||Object.keys(row.data).some(k=>!f.columns.some(c=>c.id===k)))return fail('Invalid row identity or values.')
  ids.add(row.key)
  const data={}
  for(const col of f.columns){
   const v=row.data[col.id]
   if(typeof v!=='string'||!v.trim())return fail(col.label+' is required.')
   const s=v.trim()
   if(col.type==='text'&&([...s].length<col.min_length||[...s].length>col.max_length))return fail(col.label+' needs '+col.min_length+' to '+col.max_length+' characters.')
   if(col.type==='enum'&&!col.options.some(o=>o.id===s))return fail('Choose a declared '+col.label+'.')
   if(f.rowPrefix?.[col.id]&&!s.startsWith(f.rowPrefix[col.id]))return fail(col.label+' must begin with '+f.rowPrefix[col.id]+'.')
   if(f.unique.includes(col.id)&&clean.some(x=>x.data[col.id].toLowerCase()===s.toLowerCase()))return fail(col.label+' must be unique.')
   data[col.id]=s
  }
  clean.push({key:row.key,data})
 }
 for(const [key,v] of Object.entries(f.mustInclude??{})){
  if(!clean.some(x=>x.data[key]===v))return {error:'Include at least one '+f.columns.find(c=>c.id===key).options.find(o=>o.id===v).label+' entry.'}
 }
 return {clean}
}
