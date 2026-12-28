import { networkInterfaces } from 'node:os'
import type { Plugin } from 'vite'

const own = () => Object.values(networkInterfaces()).flat().map((a) => a!)

/** The address of this computer in the home network. Virtual networks of Docker, WSL, and VPN usually have other ranges. */
export function homeAddress() {
  const all = own().filter((a) => a.family === 'IPv4' && !a.internal).map((a) => a.address)
  return all.find((a) => a.startsWith('192.168.')) ?? all.find((a) => a.startsWith('10.')) ?? all[0]
}

/**
 * The home address is for phones: Google does not return anyone to it. When it is opened on this very computer,
 * the page leads to the usual address, where every way to sign in works.
 */
export const usualAddress = (address: string): Plugin => ({
  name: 'usual-address',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const from = req.socket.remoteAddress?.replace('::ffff:', '')
      const page = req.method === 'GET' && !req.url?.startsWith('/api/') && req.headers.accept?.includes('text/html')
      if (!page || !own().some((a) => a.address === from)) return next()
      res.writeHead(302, { Location: `${address}${req.url}`, 'Cache-Control': 'no-store' }).end()
    })
  },
})
