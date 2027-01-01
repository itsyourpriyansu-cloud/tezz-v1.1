// Putting the app on the phone. Some browsers ask for it themselves, on the others we say how.
let asked
addEventListener('beforeinstallprompt', e => { e.preventDefault(); asked = e })
export const isOnPhone = () => matchMedia('(display-mode: standalone)').matches
/** True when the browser could ask. Then nobody has to explain anything. */
export async function putOnPhone() {
  const now = asked
  asked = undefined
  await now?.prompt()
  return Boolean(now)
}
