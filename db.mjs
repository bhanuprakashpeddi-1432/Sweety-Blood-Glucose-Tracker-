import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { PGlite } from '@electric-sql/pglite'
import { PrismaPGlite } from 'pglite-prisma-adapter'
import { readFile, readdir } from 'node:fs/promises'

process.env.TZ ||= 'Asia/Kolkata'
export const today = () => new Date().toLocaleDateString('sv-SE')

export async function connect(memory = false) {
  if (!memory && process.env.DATABASE_URL) {
    const adapter = new PrismaPg({connectionString: process.env.DATABASE_URL})
    const db = new PrismaClient({adapter})
    await db.$connect()
    return db
  }

  const local = new PGlite(memory ? undefined : '.data')
  const folder = new URL('./prisma/migrations/',import.meta.url)
  await local.exec('CREATE TABLE IF NOT EXISTS embedded_migrations (name text PRIMARY KEY)')
  for (const name of (await readdir(folder)).filter(n=>/^\d+_/.test(n)).sort()) {
    const {rows} = await local.query('SELECT name FROM embedded_migrations WHERE name=$1',[name])
    if (rows.length) continue
    const sql = await readFile(new URL(name+'/migration.sql',folder),'utf8')
    await local.transaction(async tx=>{
      // Embedded journals created before migration tracking already have the initial tables.
      const existing = (await tx.query("SELECT to_regclass('public.users') AS users")).rows[0].users
      if (name!=='202612150001_init' || !existing) await tx.exec(sql)
      await tx.query('INSERT INTO embedded_migrations(name) VALUES ($1)',[name])
    })
  }
  return new PrismaClient({adapter:new PrismaPGlite(local)}).$extends({
    client: {
      async close() {
        await this.$disconnect()
        await local.close()
      }
    }
  })
}
