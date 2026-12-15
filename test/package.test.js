import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import manifest from '../package.json' with {type:'json'}

test('package contains only the reviewed, dependency-free runtime',()=>{
  const [result]=JSON.parse(execFileSync('npm',['pack','--dry-run','--ignore-scripts','--json'],{encoding:'utf8'}))
  const expected=['package.json','README.md','NOTICE.md','LICENSE','src/index.js','src/journey.js','src/contract-mock.js','src/bounded-format.js','src/registry.js','src/mobile.js','src/rows.js','src/calendar.js','src/constraints.js']
  assert.deepEqual(result.files.map(f=>f.path).sort(),expected.sort())
  assert.equal(result.bundled.length,0)
  assert.equal(manifest.dependencies,undefined)
})
