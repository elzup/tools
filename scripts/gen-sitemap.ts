// src/data/pageMeta.ts から public/sitemap.xml を作る。build の前に毎回走らせる (生成物は git 管理外)
// 使い方: node scripts/gen-sitemap.ts
import { writeFileSync } from 'node:fs'
import { buildSitemap } from '../src/data/pageMeta.ts'

const out = new URL('../public/sitemap.xml', import.meta.url)
writeFileSync(out, buildSitemap())
console.log(`sitemap: ${out.pathname}`)
