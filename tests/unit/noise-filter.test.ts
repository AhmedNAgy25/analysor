import { describe, expect, it } from 'vitest'
import {
  classifyEntry,
  detectPrimaryOrigin,
  filterNoise,
  isLoopbackHost,
  countNoiseByType,
} from '../../src/shared/lib/noise-filter'
import { makeEntry } from './helpers'

describe('noise-filter', () => {
  describe('isLoopbackHost', () => {
    it('identifies localhost variants', () => {
      expect(isLoopbackHost('localhost')).toBe(true)
      expect(isLoopbackHost('127.0.0.1')).toBe(true)
      expect(isLoopbackHost('[::1]')).toBe(true)
      expect(isLoopbackHost('0.0.0.0')).toBe(true)
      expect(isLoopbackHost('app.localhost')).toBe(true)
      expect(isLoopbackHost('example.com')).toBe(false)
      expect(isLoopbackHost('192.168.1.1')).toBe(false)
    })
  })

  describe('classifyEntry & detectPrimaryOrigin', () => {
    it('detects primary origin from first document', () => {
      const entries = [
        makeEntry({
          url: { protocol: 'http', host: 'localhost', port: '3000', pathname: '/api/ping', search: '', full: 'http://localhost:3000/api/ping' },
          resourceType: 'fetch',
        }),
        makeEntry({
          url: { protocol: 'http', host: 'localhost', port: '3000', pathname: '/', search: '', full: 'http://localhost:3000/' },
          resourceType: 'document',
          mimeType: 'text/html',
        }),
      ]

      const origin = detectPrimaryOrigin(entries)
      expect(origin).toEqual({ host: 'localhost', port: '3000', isLoopback: true })
    })

    it('classifies WebSocket and status 101 as dev_tooling', () => {
      const wsEntry = makeEntry({
        url: { protocol: 'ws', host: 'localhost', port: '5173', pathname: '/', search: '', full: 'ws://localhost:5173/' },
        status: 101,
      })
      const result = classifyEntry(wsEntry)
      expect(result.isNoise).toBe(true)
      expect(result.category).toBe('dev_tooling')
    })

    it('classifies Vite HMR signatures as dev_tooling', () => {
      const viteClient = makeEntry({
        url: { protocol: 'http', host: 'localhost', port: '5173', pathname: '/@vite/client', search: '', full: 'http://localhost:5173/@vite/client' },
      })
      const vitePing = makeEntry({
        url: { protocol: 'http', host: 'localhost', port: '5173', pathname: '/', search: '?__vite_ping', full: 'http://localhost:5173/?__vite_ping' },
      })
      const viteDep = makeEntry({
        url: { protocol: 'http', host: 'localhost', port: '5173', pathname: '/node_modules/.vite/deps/react.js', search: '', full: 'http://localhost:5173/node_modules/.vite/deps/react.js' },
      })

      expect(classifyEntry(viteClient).category).toBe('dev_tooling')
      expect(classifyEntry(vitePing).category).toBe('dev_tooling')
      expect(classifyEntry(viteDep).category).toBe('dev_tooling')
    })

    it('classifies Next.js and Turbopack HMR signatures as dev_tooling', () => {
      const nextHmr = makeEntry({
        url: { protocol: 'http', host: 'localhost', port: '3000', pathname: '/_next/webpack-hmr', search: '', full: 'http://localhost:3000/_next/webpack-hmr' },
      })
      const turboHmr = makeEntry({
        url: { protocol: 'http', host: 'localhost', port: '3000', pathname: '/__turbopack-hmr__', search: '', full: 'http://localhost:3000/__turbopack-hmr__' },
      })

      expect(classifyEntry(nextHmr).category).toBe('dev_tooling')
      expect(classifyEntry(turboHmr).category).toBe('dev_tooling')
    })

    it('classifies Source Maps as dev_tooling', () => {
      const mapEntry = makeEntry({
        url: { protocol: 'http', host: 'localhost', port: '3000', pathname: '/assets/index.js.map', search: '', full: 'http://localhost:3000/assets/index.js.map' },
      })
      expect(classifyEntry(mapEntry).category).toBe('dev_tooling')
    })

    it('classifies chrome-extension requests as browser_noise', () => {
      const extEntry = makeEntry({
        url: { protocol: 'chrome-extension', host: 'abcdef', port: '', pathname: '/background.js', search: '', full: 'chrome-extension://abcdef/background.js' },
      })
      expect(classifyEntry(extEntry).category).toBe('browser_noise')
    })

    it('classifies localhost 404 favicon as browser_noise', () => {
      const favEntry = makeEntry({
        url: { protocol: 'http', host: 'localhost', port: '3000', pathname: '/favicon.ico', search: '', full: 'http://localhost:3000/favicon.ico' },
        status: 404,
      })
      expect(classifyEntry(favEntry).category).toBe('browser_noise')
    })

    it('classifies unrelated localhost daemons when profiling a remote site', () => {
      const primaryOrigin = { host: 'example.com', port: '', isLoopback: false }
      const localDaemon = makeEntry({
        url: { protocol: 'http', host: 'localhost', port: '8080', pathname: '/metrics', search: '', full: 'http://localhost:8080/metrics' },
      })
      const result = classifyEntry(localDaemon, primaryOrigin)
      expect(result.isNoise).toBe(true)
      expect(result.category).toBe('unrelated_loopback')
    })

    it('classifies unrelated port daemon when profiling a local app', () => {
      const primaryOrigin = { host: 'localhost', port: '3000', isLoopback: true }
      const diffPortDaemon = makeEntry({
        url: { protocol: 'http', host: 'localhost', port: '9090', pathname: '/api', search: '', full: 'http://localhost:9090/api' },
      })
      const result = classifyEntry(diffPortDaemon, primaryOrigin)
      expect(result.isNoise).toBe(true)
      expect(result.category).toBe('unrelated_loopback')
    })

    it('preserves legitimate application traffic on local app', () => {
      const primaryOrigin = { host: 'localhost', port: '3000', isLoopback: true }
      const appApi = makeEntry({
        url: { protocol: 'http', host: 'localhost', port: '3000', pathname: '/api/users', search: '', full: 'http://localhost:3000/api/users' },
      })
      const appHtml = makeEntry({
        url: { protocol: 'http', host: 'localhost', port: '3000', pathname: '/dashboard', search: '', full: 'http://localhost:3000/dashboard' },
      })

      expect(classifyEntry(appApi, primaryOrigin).category).toBe('clean')
      expect(classifyEntry(appHtml, primaryOrigin).category).toBe('clean')
    })
  })

  describe('filterNoise & countNoiseByType', () => {
    it('filters dev noise by default while preserving clean app requests', () => {
      const primaryOrigin = { host: 'localhost', port: '3000', isLoopback: true }
      const entries = [
        makeEntry({
          url: { protocol: 'http', host: 'localhost', port: '3000', pathname: '/', search: '', full: 'http://localhost:3000/' },
        }),
        makeEntry({
          url: { protocol: 'ws', host: 'localhost', port: '3000', pathname: '/_next/webpack-hmr', search: '', full: 'ws://localhost:3000/_next/webpack-hmr' },
          status: 101,
        }),
        makeEntry({
          url: { protocol: 'http', host: 'localhost', port: '3000', pathname: '/api/data', search: '', full: 'http://localhost:3000/api/data' },
        }),
        makeEntry({
          url: { protocol: 'http', host: 'localhost', port: '3000', pathname: '/bundle.js.map', search: '', full: 'http://localhost:3000/bundle.js.map' },
        }),
      ]

      const counts = countNoiseByType(entries, primaryOrigin)
      expect(counts.clean).toBe(2)
      expect(counts.dev_tooling).toBe(2)

      const clean = filterNoise(entries, {}, primaryOrigin)
      expect(clean.length).toBe(2)
      expect(clean.map((e) => e.url.pathname)).toEqual(['/', '/api/data'])
    })
  })
})
