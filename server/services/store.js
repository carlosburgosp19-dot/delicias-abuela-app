import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DEFAULT_DATA_DIR = path.resolve(__dirname, '../data')

export function getDataDir() {
  const dir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : DEFAULT_DATA_DIR
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
  return dir
}

function filePath(name) {
  return path.join(getDataDir(), `${name}.json`)
}

export function readStore(name, fallback) {
  const target = filePath(name)
  try {
    if (!fs.existsSync(target)) return structuredClone(fallback)
    const raw = fs.readFileSync(target, 'utf8')
    return JSON.parse(raw)
  } catch {
    return structuredClone(fallback)
  }
}

export function writeStore(name, value) {
  const target = filePath(name)
  const tmp = `${target}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2), 'utf8')
  fs.renameSync(tmp, target)
  return value
}
