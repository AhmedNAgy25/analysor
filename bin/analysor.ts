#!/usr/bin/env node
import { main, reportFatal } from '../src/adapters/cli/index'

main().catch(reportFatal)
