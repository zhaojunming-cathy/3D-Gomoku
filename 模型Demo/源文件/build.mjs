import {build} from 'esbuild'
import fs from 'node:fs'
const code=await build({entryPoints:['源文件/view.js'],format:'iife',bundle:true,write:false,minify:true,target:'es2022',loader:{'.glb':'binary','.png':'dataurl'}})
fs.writeFileSync('index.html',fs.readFileSync('源文件/index.html','utf8').replace('/*APP*/',()=>code.outputFiles[0].text.replaceAll('</script','<\\/script')))
