import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import manifest from '../package.json' with {type:'json'}
test('runtime has only local module imports and no embedded transport',()=>{
  assert.deepEqual(Object.keys(manifest.exports),['.','./mobile'])
  assert(!manifest.dependencies&&!manifest.optionalDependencies&&!manifest.peerDependencies)
  assert(!Object.keys(manifest.scripts).some(name=>/install|publish|pack|prepare/.test(name)))
  for(const file of readdirSync('src')){
    const text=readFileSync('src/'+file,'utf8')
    for(const [,dependency] of text.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g))assert.match(dependency,/^\.\/[a-z-]+\.js$/)
    assert.doesNotMatch(text,/\b(fetch|WebSocket|XMLHttpRequest|sendBeacon|eval|import)\s*\(|sourceMappingURL|https?:\/\//)
  }
})
