export function day(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value.startsWith('0000'))return NaN
 const time=Date.parse(value+'T00:00:00Z')
 return Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===value?time/86400000:NaN
}
export function dateError(field,values){
 const {min,max,start,days,byId,catalog}=field.calendar
 const date=day(values[field.id])
 if(!Number.isFinite(date))return 'Enter a valid calendar date (YYYY-MM-DD).'
 if(min&&date<day(min))return 'Choose a date on or after '+min+'.'
 if(max&&date>day(max))return 'Choose a date on or before '+max+'.'
 if(start){
 const span=date-day(values[start])+1
 const cap=byId?byId[values[catalog]]:days
 if(!Number.isInteger(span)||span<1)return 'End date cannot precede start date.'
 if(!Number.isSafeInteger(cap)||span>cap)return 'The inclusive window must not exceed '+cap+' days.'
 }
}
