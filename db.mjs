import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { PGlite } from '@electric-sql/pglite'
import { PrismaPGlite } from 'pglite-prisma-adapter'
import { readFile } from 'node:fs/promises'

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
  const migration = new URL('./prisma/migrations/202612150001_init/migration.sql', import.meta.url)
  const {rows} = await local.query("SELECT to_regclass('public.users') AS existing")
  if (!rows[0].existing) await local.exec(await readFile(migration, 'utf8'))
  return new PrismaClient({adapter:new PrismaPGlite(local)}).$extends({
    client: {
      async close() {
        await this.$disconnect()
        await local.close()
      }
    }
  })
}
