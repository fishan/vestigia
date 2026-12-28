import { networkInterfaces } from 'node:os'

/** The address of this computer in the home network. Virtual networks of Docker, WSL, and VPN usually have other ranges. */
export function homeAddress() {
  const all = Object.values(networkInterfaces()).flat().map((a) => a!).filter((a) => a.family === 'IPv4' && !a.internal).map((a) => a.address)
  return all.find((a) => a.startsWith('192.168.')) ?? all.find((a) => a.startsWith('10.')) ?? all[0]
}
