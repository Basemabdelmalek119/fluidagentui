import React, {useEffect, useRef, useState} from 'react'
import {Keyboard, TextInput, KeyboardAvoidingView, Platform, ScrollView, useWindowDimensions, View} from 'react-native'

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
  return <KeyboardAvoidingView style={[{flex:1},style]} behavior={Platform.OS==='ios'?'padding':undefined}>
    <View style={{flex:1}} onLayout={e=>setViewport(e.nativeEvent.layout.height)}>
      <ScrollView key={stepId} ref={scroller} onLayout={layout} onFocus={onViewportLayout?undefined:revealInput}
        onContentSizeChange={onContentSizeChange} keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag">
        <View ref={body} collapsable={false} style={contentStyle}>{children}</View>
        {inline && footer}
      </ScrollView>
      {!inline && footer}
    </View>
  </KeyboardAvoidingView>
}
