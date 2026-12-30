// Select once during boot. Signing in or out reloads the game so in-memory
// pilots and campaign progress cannot leak into another player's saves.
let account = "";
export function selectAccount(id: string) {
  account = id;
}

export function profileKey(key: string) {
  return account ? key + "." + account : key;
}
