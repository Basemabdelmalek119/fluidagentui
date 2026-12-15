import React, {useEffect, useState, useRef, useSyncExternalStore} from 'react'
import {TaskFrame} from './TaskFrame'
import {AppState, BackHandler, Keyboard, Pressable,
  useWindowDimensions, StyleSheet, Text, TextInput, View} from 'react-native'

export function Action({label, onPress, primary, disabled, expand}) {
  return <Pressable accessibilityRole="button" accessibilityState={{disabled:!!disabled}}
    disabled={disabled} onPress={onPress} style={({pressed})=>[s.button,expand && s.grow,primary && s.primary,
      disabled && s.disabled,pressed && s.pressed]}>
    <Text style={[s.buttonText,primary && s.white,disabled && s.muted]}>{label}</Text>
  </Pressable>
}

function Option({label, multi, selected, disabled, onPress}) {
  return <Pressable accessibilityRole={multi?'checkbox':'radio'} accessibilityLabel={label}
    accessibilityState={{checked:selected, disabled}} disabled={disabled} onPress={onPress}
    style={({pressed})=>[s.option,selected && s.selected, pressed && s.pressed]}>
    <View style={[s.indicator, multi && s.square,selected && s.filled]}>
      {selected && (multi ? <Text style={s.tick}>✓</Text> : <View style={s.dot}/>)}
    </View>
    <Text style={s.optionText}>{label}</Text>
  </Pressable>
}

function Rows({field, value, disabled, change, focus}) {
  const next=useRef(0)
  function add(){
    let key
    do { key='row-'+next.current++ } while(value.some(row=>row.key===key))
    change(field.id,[...value,{key,data:{}}])
  }
  return <View style={s.group}>
    <Text style={s.label}>{field.label}</Text>
    {value.map((row,i)=><View style={s.group} key={row.key}>
      <Text style={s.note}>{field.rowLabel || field.label} {i+1}</Text>
      {field.columns.map(col=><Field key={col.id} field={{label:col.label,id:row.key+'-'+col.id,
        kind:col.type==='enum'?'choice':'text',values:col.options?.map(v=>[v.id,v.label])}}
        value={row.data[col.id]??''} disabled={disabled} focus={focus}
        change={(_,v)=>change(field.id,value.map(r=>r===row?{...r,data:{...r.data,[col.id]:v}}:r))}/>)}
      <Action label={'Remove entry '+(i+1)} disabled={disabled} onPress={()=>change(field.id,value.filter(r=>r!==row))}/>
    </View>)}
    {value.length<field.max && <Action label="Add entry" disabled={disabled} onPress={add}/>}
  </View>
}

function Field({field:f, value, disabled, change, focus, choose}) {
  const input=useRef(null), top=useRef(0)
  const [query,search]=useState('')
  const [limit,more]=useState(10)
  if(f.kind==='files')return <View style={s.group}>
    <Text style={s.label}>{f.label}</Text>
    <Text style={s.note}>{f.fileKind==='photo'?'JPG':'PDF or JPG'} · up to {f.maxFiles} · {f.maxBytes} bytes each</Text>
    {value.map((file,i)=><View key={i}>
      <Text style={s.body}>{file.name}</Text>
      <Action label={'Remove '+file.name} disabled={disabled}
        onPress={()=>change(f.id,value.filter((_,idx)=>idx!==i))}/>
    </View>)}
    {value.length<f.maxFiles && <Action label={'Choose file for '+f.label}
      disabled={disabled} onPress={()=>choose(f,value)}/>}
  </View>
  if(f.kind==='rows') return <Rows field={f} {...{value,disabled,change,focus}}/>
  if (f.kind==='copy') return <Text style={s.body}>{f.label}</Text>
  const multi = f.kind==='checklist'
  const options=(f.values??[]).filter(([key])=>!!key)
  const large=options.length>10
  const matches=options.filter(([,label])=>label.toLowerCase().includes(query.trim().toLowerCase()))
  const chosen=options.filter(([id])=>multi?value.includes(id):value===id)
  return <View style={s.group} onLayout={e=>{top.current=e.nativeEvent.layout.y}}>
    <Text style={s.label} onPress={['text','longText'].includes(f.kind)?()=>input.current?.focus():undefined}>{f.label}</Text>
    {large && <>
      {chosen.map(([id,label])=><Text style={s.value} key={id}>Selected · {label}</Text>)}
      <TextInput accessibilityLabel={'Search '+f.label} style={s.input} editable={!disabled}
        value={query} placeholder="Search" onFocus={()=>focus(top)} onBlur={()=>focus(null)}
        onChangeText={v=>{search(v);more(10)}}/>
      {!matches.length && <Text accessibilityRole="alert" style={s.note}>No matches. Change your search.</Text>}
    </>}
    {f.kind==='choice' || multi ? matches.slice(0,limit).map(([key,label])=>{
      const selected=multi ? value.includes(key) : value===key
      const toggle=()=>change(f.id,multi ? (selected ? value.filter(v=>v!==key) : [...value,key]) : key)
      return <Option key={key} {...{label,multi,selected,disabled}} onPress={toggle}/>
    }) : <TextInput ref={input} onFocus={()=>focus(top)} onBlur={()=>focus(null)} testID={"field-"+f.id} accessibilityLabel={f.label}
        style={[s.input,f.kind==='longText' && s.large]} multiline={f.kind==='longText'}
        editable={!disabled} value={value} onChangeText={v=>change(f.id,v)} returnKeyType={f.kind==='text'?'done':'default'}/>}
    {matches.length>limit && <Action label="Show more" disabled={disabled} onPress={()=>more(n=>n+10)}/>}
    {large && !!query && <Action label="Clear search" disabled={disabled} onPress={()=>{search('');more(10)}}/>}
  </View>
}

// This example binds supported fields to the host's own controls. Keep one
// session per task and use your navigation framework's focus events as well.
// The full question immediately follows the alert. Keep other rules intact.
function inlineMessage(field,message) {
  return field.label?.trim().endsWith('?') && message===field.label+' is required.'
    ? 'Please answer this question.' : message
}

export function JourneyScreen({session, title, onExit, preparationOnly=false, pickFile, allowPresetChoices=false}) {
  const {height,width,fontScale}=useWindowDimensions()
  const sideBySide=height<width && width/fontScale>=380
  const state=useSyncExternalStore(session.subscribe,session.getSnapshot)
  const {step,index,count,fields,values,review,acknowledgement,checked,done,busy,error,active}=state
  const pending=useRef(null)
  const scroll=useRef(null), focused=useRef(null), exit=useRef(onExit)
  exit.current=onExit
  function reveal() {
    const field=focused.current
    if(field) scroll.current?.scrollTo({y:Math.max(0,field.current-(height<width?4:16)),animated:false})
  }
  function focus(field) {
    focused.current=field
    if (field && Keyboard.isVisible()) reveal()
  }
  useEffect(()=>{
    const keyboard=Keyboard.addListener('keyboardDidShow',reveal)
    return ()=>keyboard.remove()
  },[])
  useEffect(()=>{
    const sync=status=>session.setActive(status==='active')
    const sub=AppState.addEventListener('change',sync)
    sync(AppState.currentState)
    const back=BackHandler.addEventListener('hardwareBackPress',()=>{
      if (!pending.current && !session.getSnapshot().busy && session.getSnapshot().active && !session.back()) exit.current()
      return true
    })
    return ()=>{sub.remove();back.remove();session.setActive(false)}
  },[session])
  useEffect(()=>{scroll.current?.scrollTo({y:0,animated:false})},[step])
  const [picking,setPicking]=useState(false), [pickerError,setPickerError]=useState('')
  useEffect(()=>{setPicking(false);setPickerError('');return ()=>{pending.current=null}},[session,step])
  async function choose(field,files) {
    if(pending.current || busy || !active)return
    const request={}
    pending.current=request
    setPicking(true)
    setPickerError('')
    try {
      const file=await pickFile(field)
      if(!file || pending.current!==request)return
      const {name,type,size}=file
      const valid=typeof name==='string' && !!name.trim() &&
        (type==='image/jpeg' || (type==='application/pdf' && field.fileKind!=='photo')) &&
        Number.isSafeInteger(size) && size>0 && size<=field.maxBytes
      const next=session.getSnapshot()
      if(!valid) setPickerError('Choose a file within the stated limits.')
      else if(next.step!==step || !next.active || !session.change(field.id,[...files,{name,type,size}]))
        setPickerError('Return to the form and choose the file again.')
    } catch {
      if(pending.current===request)setPickerError('File unavailable. Try again.')
    } finally {
      if(pending.current===request){pending.current=null;setPicking(false)}
    }
  }
  const unsupported=fields.some(f=>{
    if(f.kind==='files')return typeof pickFile!=='function'
    if(f.map)return !allowPresetChoices || f.kind!=='choice' || f.map.mode==='free-pin' ||
      !f.values.every(([key])=>!key||f.map.points?.some(point=>point.choice===key))
    return !['text','longText','choice','copy','checklist','rows'].includes(f.kind)
  })
  const disabled=busy || picking || !active
  const fieldError=error?.fieldId && fields.some(f=>f.id===error.fieldId) ? error.fieldId : null
  const reviewing=step.pattern==='review'
  const forward=()=>{Keyboard.dismiss(); void session.advance()}
  const actions=(
    <>
      {reviewing && preparationOnly && <Text style={s.note}>Draft only. No submission.</Text>}
      {!done && !unsupported && !(reviewing && preparationOnly) && <Action expand={sideBySide} primary label={busy?'Please wait…':reviewing?'Confirm':'Continue'}
        disabled={disabled || (!!acknowledgement && !checked)} onPress={forward}/>}
      <Action expand={sideBySide} label={done?'Done':index===0?'Cancel':reviewing?'Edit details':'Back'}
        disabled={disabled} primary={done} onPress={done||index===0?onExit:session.back}/>
    </>
  )
  return <TaskFrame scrollRef={scroll} actions={actions}
    onViewportLayout={reveal} contentStyle={[s.content,sideBySide && {paddingBottom:8}]}
    footerStyle={[s.footer,sideBySide && {flexDirection:'row',paddingTop:6,paddingBottom:6}]}
    onContentSizeChange={()=>{if(error && !fieldError)scroll.current?.scrollToEnd(); else if(!error)reveal()}}>
      <View style={s.row}>
        <Text style={[s.kicker,s.grow]}>{title===step.title?step.pattern.toUpperCase():title.toUpperCase()}</Text>
        <Text style={s.note}>{index+1} of {count}</Text>
      </View>
      <View style={s.track} accessible={false}>
        {Array.from({length:count},(_,i)=><View key={i} style={[s.segment,i<=index && s.primary]}/>)}
      </View>
      <Text accessibilityRole="header" style={s.heading}>{step.title}</Text>
      {unsupported ? <Text accessibilityRole="alert" style={s.error}>This step needs a control this app does not support.</Text> :
        fields.map((field,i)=><React.Fragment key={field.id??i}>
          {fieldError && field.id===fieldError &&
            <Text accessibilityRole="alert" accessibilityLiveRegion="assertive"
              onLayout={e=>scroll.current?.scrollTo({y:Math.max(0,e.nativeEvent.layout.y-12),animated:false})}
              style={s.error}>{inlineMessage(field,error.message)}</Text>}
          <Field {...{field,disabled}} value={values[field.id]} change={session.change} choose={choose} focus={focus}/>
        </React.Fragment>)}
      {review.map(({label,value},i)=><View key={i} style={s.answer}>
        <Text style={s.note}>{label}</Text><Text style={s.value}>{String(value)}</Text>
      </View>)}
      {acknowledgement && <Option multi label={acknowledgement} selected={checked} disabled={disabled}
        onPress={()=>session.acknowledge(!checked)}/>}
      {done && <View style={s.answer}>
        <Text style={s.note}>Demo reference</Text><Text selectable style={s.value}>{state.receipt.reference}</Text>
      </View>}
      {pickerError && <Text accessibilityRole="alert" style={s.error}>{pickerError}</Text>}
      {error && !fieldError && <Text accessibilityRole="alert" accessibilityLiveRegion="assertive" style={s.error}>{error.message}</Text>}
  </TaskFrame>
}

const ink='#1D1930', violet='#543BC5', line='#D9D6E4'
export const styles=StyleSheet.create({
  page:{flex:1,backgroundColor:'#FCFBF8'},grow:{flex:1},
  brand:{flexDirection:'row',alignItems:'center',gap:11,paddingHorizontal:22,paddingVertical:14},
  books:{flexDirection:'row',alignItems:'flex-end',gap:3},
  spine:{width:5,backgroundColor:violet,borderRadius:2},
  brandName:{color:ink,fontWeight:'700',fontSize:20,letterSpacing:-0.6},
  home:{flex:1,justifyContent:'center',padding:26,gap:20},
  content:{padding:22,gap:18,paddingBottom:16},
  row:{flexDirection:'row',alignItems:'center',gap:12},
  kicker:{fontSize:13,letterSpacing:1.3,color:violet,fontWeight:'700'},
  track:{flexDirection:'row',gap:6},segment:{flex:1,borderRadius:4,height:4,backgroundColor:'#E4E0EF'},
  heading:{color:ink,fontSize:33,fontWeight:'700',letterSpacing:-1,marginBottom:4},
  body:{color:'#494558',fontSize:18,lineHeight:27},note:{color:'#635F71',fontSize:15},
  group:{gap:10},label:{color:ink,fontSize:16,fontWeight:'600'},
  option:{alignItems:'center',flexDirection:'row',gap:14,minHeight:62,padding:16,
    backgroundColor:'white',borderColor:line,borderWidth:1,borderRadius:16},
  optionText:{flex:1,fontSize:17,fontWeight:'500',color:ink},
  selected:{borderColor:violet,backgroundColor:'#F1EEFF'},
  indicator:{height:22,width:22,borderWidth:1.5,borderRadius:12,borderColor:'#817C92',alignItems:'center',justifyContent:'center'},
  square:{borderRadius:6},filled:{backgroundColor:violet,borderColor:violet},
  dot:{width:9,height:9,borderRadius:5,backgroundColor:'white'},
  tick:{fontSize:15,color:'white',fontWeight:'700'},
  input:{minHeight:56,padding:15,borderColor:'#837D98',borderWidth:1,borderRadius:14,fontSize:17,color:ink,backgroundColor:'white'},
  large:{minHeight:100,textAlignVertical:'top'},
  answer:{gap:5,paddingBottom:16,borderBottomWidth:1,borderColor:line},
  value:{color:ink,fontSize:20,fontWeight:'600'},
  footer:{paddingHorizontal:22,paddingTop:14,paddingBottom:12,borderTopWidth:StyleSheet.hairlineWidth,borderColor:line,gap:8},
  button:{minHeight:50,borderRadius:15,justifyContent:'center',alignItems:'center',padding:12},
  buttonText:{fontSize:17,fontWeight:'600',color:violet,textAlign:'center'},white:{color:'white'},
  primary:{backgroundColor:violet},disabled:{backgroundColor:'#E8E6EF'},muted:{color:'#605C70'},
  pressed:{opacity:0.76},error:{color:'#A32532',fontSize:16,fontWeight:'500'}
})
const s=styles
