import fs from 'node:fs'
import { units, hideNames, INNER, ROUTINE } from '../src/engine.ts'
const U = units(JSON.parse(fs.readFileSync('data/entries.json','utf8')))
fs.writeFileSync('data/units.json', JSON.stringify(U)); fs.writeFileSync('data/in.json', JSON.stringify([...INNER, ...ROUTINE, ...U.map(u => hideNames(u.text))])); console.log(U.length)
