import fs from 'node:fs'
import {createRequire} from 'node:module'
const esbuild=createRequire(new URL('../tiny-svg-editor/package.json',import.meta.url))('esbuild')
fs.writeFileSync('source/browser.txt',esbuild.buildSync({entryPoints:['source/index.js'],bundle:true,write:false,format:'iife',globalName:'baseline'}).outputFiles[0].text)
fs.copyFileSync('source/index.ts','source/index.ts.txt')
const js=esbuild.buildSync({entryPoints:['app.mjs'],bundle:true,write:false,format:'iife',loader:{'.txt':'text'}}).outputFiles[0].text
fs.unlinkSync('source/index.ts.txt');fs.unlinkSync('source/browser.txt')
fs.writeFileSync('SideFX-Foundry.html',fs.readFileSync('frame.html','utf8').replace('/*BUNDLE*/',()=>js.replaceAll(/<\/script/ig,'<\\/script')))
