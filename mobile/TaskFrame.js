import React, {useEffect, useRef, useState} from 'react'
import {Dimensions, Keyboard, TextInput, KeyboardAvoidingView, Platform, ScrollView, useWindowDimensions, View} from 'react-native'

// Android keyboard screen coordinates and window coordinates can have
// different origins. Use the keyboard height minus any shrink already
// applied by the host. A settled layout after dismissal is the new baseline.
function AndroidFrame({children,style}) {
  const frame=useRef(null), resting=useRef(null), sequence=useRef(0)
  const [inset,setInset]=useState(0)
  function sync(metrics) {
    const ticket=++sequence.current
    if(!metrics?.height)setInset(0)
    frame.current?.measureInWindow((x,y,width,height)=>{
      if(!frame.current || ticket!==sequence.current || !height)return
      if(!metrics?.height){
        resting.current={width,height}
        return
      }
      const base=resting.current
      const shrink=base?.width===width ? Math.max(0,base.height-height)
        : Math.max(0,Dimensions.get('screen').height-y-height)
      setInset(Math.ceil(Math.max(0,metrics.height-shrink)))
    })
  }
  useEffect(()=>{
    const show=Keyboard.addListener('keyboardDidShow',event=>sync(event.endCoordinates))
    const hide=Keyboard.addListener('keyboardDidHide',()=>sync(null))
    sync(Keyboard.metrics?.())
    return ()=>{sequence.current++;show.remove();hide.remove()}
  },[])
  return <View ref={frame} collapsable={false} style={style}
    onLayout={()=>sync(Keyboard.metrics?.())}>
    {children}
    <View accessible={false} pointerEvents="none" style={{height:inset}}/>
  </View>
}
const Frame=Platform.OS==='android'?AndroidFrame:KeyboardAvoidingView

// Compare the available height to the actual footer and type size. If a
// pinned footer would hide the editor, put actions at the end of the same
// scroll view. The input tree stays mounted when the device rotates.
export function TaskFrame({children,actions,contentStyle,footerStyle,style,stepId,
  scrollRef,onViewportLayout,onContentSizeChange}) {
  const {fontScale}=useWindowDimensions()
  const [viewport,setViewport]=useState(0)
  const [bar,setBar]=useState(0)
  const ownScroll=useRef(null), body=useRef(null), available=useRef(0)
  const scroller=scrollRef ?? ownScroll
  // Hosts may already manage their own field anchors. Otherwise use the
  // actual content ancestor, so a focus in another task cannot move this one.
  function revealInput() {
    if(onViewportLayout || !body.current || !available.current)return
    const field=TextInput.State.currentlyFocusedInput()
    const parent=body.current
    if(!field)return
    field.measureLayout(parent,(_,y,w,h)=>{
      if(body.current!==parent || field!==TextInput.State.currentlyFocusedInput())return
      const space=Math.max(0,available.current-h-12)
      scroller.current?.scrollTo({y:Math.max(0,y-Math.min(56,space)),animated:false})
    },()=>{})
  }
  useEffect(()=>{
    if(onViewportLayout)return
    const token=Keyboard.addListener('keyboardDidShow',revealInput)
    return ()=>token.remove()
  },[stepId,scrollRef,onViewportLayout])
  function layout(event) {
    available.current=event.nativeEvent.layout.height
    if(onViewportLayout)onViewportLayout(event)
    else revealInput()
  }
  const inline=viewport>0 && bar>0 && viewport-bar<Math.max(96,Math.ceil(fontScale*56))
  const footer=actions && <View onLayout={e=>setBar(e.nativeEvent.layout.height)}
    style={footerStyle}>{actions}</View>
  return <Frame style={[{flex:1},style]} behavior={Platform.OS==='ios'?'padding':undefined}>
    <View style={{flex:1}} onLayout={e=>setViewport(e.nativeEvent.layout.height)}>
      <ScrollView key={stepId} ref={scroller} onLayout={layout} onFocus={onViewportLayout?undefined:revealInput}
        onContentSizeChange={onContentSizeChange} keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag">
        <View ref={body} collapsable={false} style={contentStyle}>{children}</View>
        {inline && footer}
      </ScrollView>
      {!inline && footer}
    </View>
  </Frame>
}
