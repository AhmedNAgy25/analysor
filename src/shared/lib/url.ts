export interface UrlParts {
  protocol: string
  host: string
  port: string
  pathname: string
  search: string
  full: string
}

/** Host as a person would write it: `localhost:5000`, without a default port. */
export function displayHost({ host, port }: Pick<UrlParts, 'host' | 'port'>): string {
  return port ? `${host}:${port}` : host
}

export function splitUrl(url: string): UrlParts {
  let protocol = ''
  let host = ''
  let port = ''
  let pathname = ''
  let search = ''
  try {
    const u = new URL(url)
    protocol = u.protocol.replace(':', '')
    host = u.hostname
    port = u.port
    pathname = u.pathname
    search = u.search
  } catch {
    const hashIdx = url.indexOf('#')
    const clean = hashIdx >= 0 ? url.slice(0, hashIdx) : url
    const qIdx = clean.indexOf('?')
    search = qIdx >= 0 ? clean.slice(qIdx) : ''
    const rest = qIdx >= 0 ? clean.slice(0, qIdx) : clean
    const schemeIdx = rest.indexOf('://')
    if (schemeIdx >= 0) {
      protocol = rest.slice(0, schemeIdx)
      const after = rest.slice(schemeIdx + 3)
      const slashIdx = after.indexOf('/')
      if (slashIdx >= 0) {
        host = after.slice(0, slashIdx)
        pathname = after.slice(slashIdx)
      } else {
        host = after
        pathname = '/'
      }
      const colonIdx = host.lastIndexOf(':')
      if (colonIdx > 0) {
        port = host.slice(colonIdx + 1)
        host = host.slice(0, colonIdx)
      }
    } else {
      pathname = rest || '/'
    }
  }
  return { protocol, host, port, pathname: pathname || '/', search, full: url }
}
