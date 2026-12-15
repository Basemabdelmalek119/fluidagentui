// Only anchored, finite, fixed-width ASCII tokens. No arbitrary regex execution.
const formats = new Map()
export function boundedFormat(pattern) {
  if (formats.has(pattern)) return formats.get(pattern)
  if (typeof pattern !== 'string' || pattern.length>160 || !pattern.startsWith('^') || !pattern.endsWith('$')) return null
  let body=pattern.slice(1,-1)
  if(body.startsWith('(')&&body.endsWith(')'))body=body.slice(1,-1)
  else if(body.includes('|'))return null
  const arms=body.split('|')
  if(arms.length>12)return null
  for(let arm of arms){
    if(!arm)return null
    while(arm){
      const token=/^(?:[a-zA-Z0-9_-]|\\d|\[(?:[A-Za-z0-9](?:-[A-Za-z0-9])?)+\])(?:\{(?:[1-9]|[12]\d|3[0-2])\})?/.exec(arm)
      if(!token)return null
      arm=arm.slice(token[0].length)
    }
  }
  try {
    const re=new RegExp('^(?:'+body+')$','u')
    if(formats.size>=128)formats.clear()
    formats.set(pattern,re)
    return re
  }catch{return null}
}
