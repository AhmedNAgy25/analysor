const fs = require('fs')
const path = require('path')

const srcDir = path.join(__dirname, '..', 'src')
const hexRegex = /#[0-9a-fA-F]{3,8}\b/g

let failures = []

function scanDir(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      scanDir(fullPath)
    } else if (entry.isFile()) {
      if (fullPath.endsWith(path.join('src', 'index.css')) || fullPath.endsWith('.md')) {
        continue
      }
      const content = fs.readFileSync(fullPath, 'utf8')
      const lines = content.split('\n')
      lines.forEach((line, index) => {
        const matches = line.match(hexRegex)
        if (matches) {
          failures.push({
            file: path.relative(path.join(__dirname, '..'), fullPath),
            line: index + 1,
            content: line.trim(),
            matches,
          })
        }
      })
    }
  }
}

scanDir(srcDir)

if (failures.length > 0) {
  console.error('❌ Found raw hex values outside src/index.css:')
  failures.forEach((f) => {
    console.error(`  ${f.file}:${f.line} -> ${f.content}`)
  })
  process.exit(1)
} else {
  console.log('✅ Theme token check passed! Zero raw hex values outside src/index.css.')
}
