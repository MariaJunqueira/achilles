// A tiny packing list. APP_FIXED=1 serves the version in which T-2 works.
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'

const page = readFileSync(new URL('./index.html', import.meta.url), 'utf8')
  .replace('__SAVES_TICKS__', process.env.APP_FIXED === '1' ? 'true' : 'false')
const port = Number(process.env.PORT ?? 4173)
createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(page)
}).listen(port, '127.0.0.1', function () { console.log(`http://127.0.0.1:${this.address().port}`) })
