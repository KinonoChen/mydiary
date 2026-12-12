import { getServerSession } from 'next-auth'
import { authOptions } from './auth'

export async function getUnlockedSession() {
  const session = await getServerSession(authOptions)
  return session?.locked ? null : session
}
