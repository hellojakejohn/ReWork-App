import { describe, it } from 'vitest'
import * as pre from '@/lib/feed/prefilter'
import * as reg from '@/lib/feed/region'
import * as tf from '@/lib/feed/title-families'
import * as sp from '@/lib/feed/specialties'
import * as gb from '@/lib/feed/grade-bands'
import * as pt from '@/lib/feed/public-stats'
import * as mr from '@/lib/feed/match-reasons'
import * as jc from '@/lib/job-checks'
const inputs: Record<string,string> = {
  empty:'', spaces:' '.repeat(50000), a:'a'.repeat(100000), aspace:'a '.repeat(50000), dash:'-'.repeat(50000),
  parens:'('.repeat(30000), commas:'a,'.repeat(40000), uni:'é\u0301'.repeat(30000), emoji:'😀'.repeat(20000),
  hash:'#1 '.repeat(30000), words:'senior staff principal lead nurse '.repeat(5000), dots:'. '.repeat(40000), nl:'x\n'.repeat(50000),
  caps:'ABC DEF '.repeat(10000), slash:'/'.repeat(50000), bars:' | '.repeat(30000), paren2:'(a) '.repeat(20000),
}
const fns: [string,(s:string)=>unknown][] = []
for (const [mn,m] of Object.entries({pre,reg,tf,sp,gb,pt,mr,jc} as Record<string,any>)) for (const [n,f] of Object.entries(m)) if (typeof f==='function' && f.length<=1 && !/^(load|save|pick|build)/.test(n)) fns.push([`${mn}.${n}`,f as any])
describe('fuzz',()=>{ it('timing',()=>{
  for (const [fn,f] of fns) for (const [k,v] of Object.entries(inputs)) {
    const t=performance.now(); let err=''
    try{ f(v) }catch(e){ err=String((e as Error).message).slice(0,60) }
    const ms=performance.now()-t
    if (ms>150 || (err && !/is not|undefined|Cannot read|must be/.test(err))) console.log('SLOW/ERR',fn,k,Math.round(ms)+'ms',err)
  }
  console.log('fns',fns.length)
},300000)})
