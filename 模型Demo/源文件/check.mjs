import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:1200,height:760}})
p.on('pageerror',e=>console.log(e.message));p.on('console',m=>{if(m.type()==='error')console.log(m.text())})
await p.goto(pathToFileURL(process.cwd()+'/index.html').href)
await p.waitForSelector('#wait',{state:'detached',timeout:12000})
const snap=async n=>{await p.waitForTimeout(620);await p.screenshot({path:'预览/'+n+'.jpg',quality:94})}
const click=t=>p.getByRole('button',{name:t,exact:true}).click({timeout:3000})
await snap('合照');await click('牵手蓄力');await snap('牵手')
await click('墨团');await click('正面');await snap('墨团');await click('侧面');await snap('侧面')
await click('团雪');await snap('团雪');await click('背面');await snap('背面')
await click('双人合照');await p.setViewportSize({width:390,height:844});await snap('手机')
}finally{await b.close()}
