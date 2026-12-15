import 'dotenv/config'
import pg from 'pg'
import { PGlite } from '@electric-sql/pglite'
import { readFile } from 'node:fs/promises'

process.env.TZ ||= 'Asia/Kolkata'
export const today = () => new Date().toLocaleDateString('sv-SE')
export async function connect(memory = false) {
  const db = memory ? new PGlite() : process.env.DATABASE_URL
    ? new pg.Pool({connectionString: process.env.DATABASE_URL})
    : new PGlite('.data')
  const sql = await readFile(new URL('./schema.sql', import.meta.url), 'utf8')
  if (db instanceof PGlite) await db.exec(sql)
  else await db.query(sql)
  return db
}
