// Run from the source checkout. Always build in a new temporary directory.
import {execFileSync} from 'node:child_process'
import {copyFileSync, mkdtempSync, readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../',import.meta.url))
const app=mkdtempSync(join(tmpdir(),'reading-room-'))
const {name,version}=JSON.parse(readFileSync(join(root,'package.json')))
const npm=(cwd,args)=>execFileSync(process.execPath,[process.env.npm_execpath,...args,'--ignore-scripts','--no-fund','--no-audit'],{cwd,stdio:'inherit'})
if(!process.env.npm_execpath)throw Error('Run npm run demo:ios from the SDK source directory.')
npm(root,['pack','--pack-destination',app,'--silent'])
for(const file of ['package.json','package-lock.json','app.json','index.js','JourneyScreen.js','TaskFrame.js','pickup.yaml']){
  copyFileSync(join(root,'mobile',file),join(app,file))
}
copyFileSync(join(root,'example','service.js'),join(app,'service.js'))
npm(app,['ci'])
npm(app,['install','./'+name.slice(1).replace('/','-')+'-'+version+'.tgz'])
console.log('Prepared app in '+app)
if(!process.argv.includes('--prepare-only')){
  console.log('Open the local project in Expo Go on your iOS simulator.')
  execFileSync(process.execPath,[join(app,'node_modules/expo/bin/cli'),'start','--localhost','--port','4897'],{
    cwd:app,stdio:'inherit',env:{...process.env,EXPO_NO_TELEMETRY:'1',NODE_OPTIONS:[process.env.NODE_OPTIONS,'--dns-result-order=ipv4first'].filter(Boolean).join(' ')}
  })
}
