import React, {useState, useEffect} from 'react'
import {registerRootComponent} from 'expo'
import {AppState, ScrollView, useWindowDimensions, StatusBar, Text, View} from 'react-native'
import {SafeAreaProvider, SafeAreaView} from 'react-native-safe-area-context'
import {createMobileSession} from '@fluidagentui/sdk/mobile'
import {createContractMock} from '@fluidagentui/sdk'
import {service, contract} from './service.js'
import {Action, JourneyScreen, styles} from './JourneyScreen.js'

function ReadingRoom() {
  const {width,height,fontScale}=useWindowDimensions()
  const compact=height<width || height<500 || fontScale>1.6
  const [session, open] = useState(null)
  const [laidOut, setLaidOut] = useState(false)
  const [active, setActive] = useState(false)
  useEffect(()=>{
    const update=status=>setActive(status==='active')
    const sub=AppState.addEventListener('change',update)
    update(AppState.currentState)
    return ()=>sub.remove()
  },[])
  function start() {
    if (!laidOut || AppState.currentState!=='active') return
    open(createMobileSession({service, contract, submit:createContractMock(contract)}))
  }
  return <SafeAreaProvider>
    <SafeAreaView style={styles.page}>
      <StatusBar barStyle="dark-content" />
      {!compact && <View style={styles.brand}>
        <View accessible={false} style={styles.books}>
          {[20,26,16].map(height => <View key={height} style={[styles.spine,{height}]} />)}
        </View>
        <Text style={styles.brandName}>Reading Room</Text>
      </View>}
      {session ? <JourneyScreen session={session} title={service.title} onExit={()=>open(null)} /> :
        <ScrollView contentContainerStyle={[styles.home,{flex:undefined,flexGrow:1}]} onLayout={()=>setLaidOut(true)}>
          <Text style={styles.kicker}>MY LIBRARY</Text>
          <Text accessibilityRole="header" style={styles.heading}>Your books are ready.</Text>
          <Text style={styles.body}>Collect them yourself or ask someone to pick them up for you.</Text>
          {laidOut && active && <Action label="Arrange pickup" primary onPress={start}/>}
          <Text style={styles.note}>Demo library · Use fictional names</Text>
        </ScrollView>}
    </SafeAreaView>
  </SafeAreaProvider>
}
registerRootComponent(ReadingRoom)
