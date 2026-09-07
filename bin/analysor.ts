#!/usr/bin/env node
import { main } from '../src/adapters/cli/index'

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
