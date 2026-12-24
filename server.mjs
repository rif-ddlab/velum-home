import http from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { randomBytes, randomUUID, scrypt, timingSafeEqual, createHash } from 'node:crypto'
import { promisify } from 'node:util'
import { readFileSync, mkdirSync, realpathSync, statSync, createReadStream } from 'node:fs'
import { dirname, join, extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

process.umask(0o077)
const root = dirname(fileURLToPath(import.meta.url))
const file = resolve(process.env.VELUM_DB || join(root, '../.velum-private/accounts.sqlite'))
if (file.startsWith(root + sep)) throw Error('База должна находиться вне корня сайта')
mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
const db = new DatabaseSync(file)
db.exec(`
  PRAGMA busy_timeout=5000;
  PRAGMA journal_mode=WAL;
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
    salt TEXT NOT NULL, hash TEXT NOT NULL, rate INTEGER NOT NULL DEFAULT 10 CHECK(rate IN (10,20,30))
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY, owner TEXT NOT NULL, expires INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT, owner TEXT NOT NULL, ref TEXT NOT NULL, created INTEGER NOT NULL,
    recipient TEXT NOT NULL, items TEXT NOT NULL, amount INTEGER NOT NULL,
    rate INTEGER NOT NULL, points INTEGER NOT NULL, status TEXT NOT NULL, tracking TEXT,
    archived INTEGER DEFAULT 0, UNIQUE(owner,ref)
  );
  CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY, orderId INTEGER REFERENCES orders(id), at INTEGER, status TEXT, place TEXT
  );
  CREATE INDEX IF NOT EXISTS history ON events(orderId);
`)
const run = (sql, ...args) => db.prepare(sql).run(...args)
const get = (sql, ...args) => db.prepare(sql).get(...args)
const all = (sql, ...args) => db.prepare(sql).all(...args)
function transaction(work) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = work()
    db.exec('COMMIT')
    return result
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}
const states = ['accepted', 'packing', 'shipped', 'transit', 'ready', 'delivered']
const [command, key, value, tracking, place = ''] = process.argv.slice(2)
if (command) {
  if (command === 'list') console.table(all('SELECT id,amount,status,tracking FROM orders ORDER BY id DESC'))
  else if (command === 'show') console.log(get('SELECT * FROM orders WHERE id=?', key))
  else if (command === 'rate' && ['10', '20', '30'].includes(value)) {
    if (!run('UPDATE users SET rate=? WHERE email=?', value, key.toLowerCase()).changes)
      throw Error('Нет такого клиента')
  } else if (command === 'status')
    transaction(() => {
      const order = get('SELECT * FROM orders WHERE id=?', key)
      if (
        !order ||
        ['cancelled', 'delivered'].includes(order.status) ||
        (value !== 'cancelled' &&
          (!states.includes(value) || states.indexOf(value) < states.indexOf(order.status)))
      )
        throw Error('Недопустимый статус')
      const track = tracking && tracking !== '-' ? tracking : order.tracking
      if (track && !/^\d{6,20}$/.test(track)) throw Error('Проверьте номер СДЭК')
      if (['shipped', 'transit', 'ready'].includes(value) && !track) throw Error('Укажите номер СДЭК')
      run('UPDATE orders SET status=?,tracking=? WHERE id=?', value, track, key)
      run('INSERT INTO events(orderId,at,status,place) VALUES(?,?,?,?)', key, Date.now(), value, place)
    })
  else throw Error('list | show ID | rate EMAIL 10/20/30 | status ID STATUS TRACK PLACE')
  db.close()
  process.exit(0)
}

const data = (path) => readFileSync(join(root, path), 'utf8')
const variants = JSON.parse(data('products.js').split('const variants=')[1])
const prices = JSON.parse(data('selection-data.js').split('const demoPrices=')[1].split(', linesById=')[0])
const products = new Map(variants.map((x) => [x.id, { ...x, price: prices[x.sku] }]))
const port = Number(process.env.PORT || 8784)
const secure = process.env.VELUM_ORIGIN?.startsWith('https://')
const digest = (s) => createHash('sha256').update(s).digest('hex')
const derive = (password, salt) =>
  promisify(scrypt)(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 })
const fail = (status, message) => {
  throw Object.assign(Error(message), { status })
}
const clean = (s, max = 128) => (typeof s === 'string' && s.trim().length <= max ? s.trim() : '')
const attempts = new Map()
function limit(key, max) {
  const now = Date.now()
  for (const [k, v] of attempts) if (v.until <= now) attempts.delete(k)
  const bucket = attempts.get(key) || { until: now + 600000, n: 0 }
  attempts.set(key, bucket)
  if (++bucket.n > max) fail(429, 'Слишком много попыток. Попробуйте через 10 минут.')
}
function profile(owner) {
  const user = get('SELECT name,email,rate FROM users WHERE id=?', owner)
  const orders = all('SELECT * FROM orders WHERE owner=? ORDER BY id DESC', owner).map((o) => ({
    id: String(o.id),
    created: o.created,
    recipient: JSON.parse(o.recipient),
    items: JSON.parse(o.items),
    amount: o.amount,
    rate: o.rate,
    points: o.points,
    status: o.status,
    tracking: o.tracking,
    archived: !!o.archived,
    events: all('SELECT at,status,place FROM events WHERE orderId=? ORDER BY id DESC', o.id),
  }))
  const valid = orders.filter((o) => o.rate && o.status !== 'cancelled')
  return {
    user,
    orders,
    rate: user ? (valid.length ? user.rate : 30) : 0,
    balance: valid.reduce((n, o) => n + (o.status === 'delivered' ? o.points : 0), 0),
    pending: valid.reduce((n, o) => n + (o.status === 'delivered' ? 0 : o.points), 0),
  }
}
async function api(req, res, path) {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  const token = digest(req.headers.cookie?.match(/(?:^|; *)velum=([a-f0-9]{64})(?:;|$)/)?.[1] || '')
  const session = get('SELECT owner FROM sessions WHERE token=? AND expires>?', token, Date.now())
  const cookie = (id, age) =>
    res.setHeader(
      'Set-Cookie',
      'velum=' + id + '; HttpOnly; SameSite=Lax; Path=/; Max-Age=' + age + (secure ? '; Secure' : ''),
    )
  function start(owner) {
    const raw = randomBytes(32).toString('hex')
    run('DELETE FROM sessions WHERE expires<=? OR token=?', Date.now(), token)
    run('INSERT INTO sessions VALUES(?,?,?)', digest(raw), owner, Date.now() + 604800000)
    cookie(raw, 604800)
  }
  if (path === '/api/me' && req.method === 'GET') return session ? profile(session.owner) : { orders: [] }
  const origin = process.env.VELUM_ORIGIN || 'http://' + req.headers.host
  if (
    req.method !== 'POST' ||
    req.headers.origin !== origin ||
    req.headers['content-type']?.split(';')[0] !== 'application/json'
  )
    fail(403, 'Недопустимый запрос')
  let raw = ''
  req.setEncoding('utf8')
  for await (const chunk of req) {
    raw += chunk
    if (raw.length > 32768) fail(413, 'Слишком большой запрос')
  }
  let body
  try {
    body = JSON.parse(raw)
  } catch {
    fail(400, 'Проверьте данные')
  }
  if (!body || typeof body !== 'object') fail(400, 'Проверьте данные')
  if (path === '/api/logout') {
    run('DELETE FROM sessions WHERE token=?', token)
    cookie('', 0)
    return {}
  }
  if (['/api/register', '/api/login'].includes(path)) {
    const email = clean(body.email, 254).toLowerCase(),
      name = clean(body.name, 80)
    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof body.password !== 'string' ||
      body.password.length < 10 ||
      body.password.length > 128
    )
      fail(400, 'Укажите электронную почту и пароль от 10 до 128 символов.')
    limit('ip:' + req.socket.remoteAddress, 40)
    limit('email:' + email, 10)
    const register = path === '/api/register'
    if (register && (!name || body.consent !== true)) fail(400, 'Укажите имя и подтвердите согласие.')
    const old = get('SELECT * FROM users WHERE email=?', email)
    const salt = old?.salt || randomBytes(16).toString('hex')
    const hash = await derive(body.password, salt)
    const owner = register ? randomUUID() : old?.id
    transaction(() => {
      if (register) {
        if (
          !run(
            'INSERT OR IGNORE INTO users(id,email,name,salt,hash) VALUES(?,?,?,?,?)',
            owner,
            email,
            name,
            salt,
            hash.toString('hex'),
          ).changes
        )
          fail(409, 'Этот адрес уже зарегистрирован. Войдите в кабинет.')
      } else if (!old || !timingSafeEqual(hash, Buffer.from(old.hash, 'hex')))
        fail(401, 'Проверьте почту и пароль.')
      if (body.transfer === true && session?.owner.startsWith('guest:'))
        run('UPDATE orders SET owner=? WHERE owner=?', owner, session.owner)
      start(owner)
    })
    return profile(owner)
  }
  if (path === '/api/archive' && session) {
    run(
      'UPDATE orders SET archived=? WHERE id=? AND owner=?',
      body.archive === true ? 1 : 0,
      Number(body.id),
      session.owner,
    )
    return {}
  }
  if (path !== '/api/orders') fail(404, 'Страница не найдена')
  limit('orders:' + req.socket.remoteAddress, 30)
  const { items, ref } = body
  const recipient = {
    name: clean(body.name),
    phone: clean(body.phone, 30),
    city: clean(body.city),
    point: clean(body.point, 300),
  }
  if (
    !Object.values(recipient).every(Boolean) ||
    !/^(\+7|8)\d{10}$/.test(recipient.phone.replace(/[ ()-]/g, '')) ||
    body.consent !== true ||
    !/^[a-f0-9-]{36}$/.test(clean(ref)) ||
    !Array.isArray(items) ||
    !items.length ||
    items.length > variants.length
  )
    fail(400, 'Проверьте состав заказа и данные получателя.')
  const seen = new Set()
  const lines = items.map((line) => {
    const [id, n, price] = Array.isArray(line) ? line : []
    const x = products.get(id)
    if (!x?.price || seen.has(id) || !Number.isInteger(n) || n < 1 || n > 9999 || x.price !== price)
      fail(409, 'Состав или стоимость заказа изменились. Проверьте корзину.')
    seen.add(id)
    return [id, n, x]
  })
  const amount = lines.reduce((sum, [, n, x]) => sum + n * x.price, 0)
  return transaction(() => {
    const owner = session?.owner || 'guest:' + randomUUID()
    if ((get('SELECT email FROM users WHERE id=?', owner)?.email || '') !== body.customer)
      fail(409, 'Сеанс изменился. Обновите страницу и проверьте данные заказа.')
    if (!session) start(owner)
    const existing = get('SELECT id FROM orders WHERE owner=? AND ref=?', owner, ref)
    if (existing) return { id: existing.id }
    const rate = profile(owner).rate
    const now = Date.now()
    const { lastInsertRowid: id } = run(
      'INSERT INTO orders(owner,ref,created,recipient,items,amount,rate,points,status) VALUES(?,?,?,?,?,?,?,?,?)',
      owner,
      ref,
      now,
      JSON.stringify(recipient),
      JSON.stringify(lines),
      amount,
      rate,
      Math.round((amount * rate) / 100),
      'accepted',
    )
    run('INSERT INTO events(orderId,at,status,place) VALUES(?,?,?,?)', id, now, 'accepted', '')
    return { id }
  })
}
const types = {
  '.pdf': 'application/pdf',
  '.jpeg': 'image/jpeg',
  '.json': 'application/json',
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.glb': 'model/gltf-binary',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
}
http
  .createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'same-origin')
    try {
      if (!process.env.VELUM_ORIGIN && !['127.0.0.1:' + port, 'localhost:' + port].includes(req.headers.host))
        fail(403, 'Недопустимый адрес')
      const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
      if (path.startsWith('/api/')) return res.end(JSON.stringify(await api(req, res, path)))
      const target = path === '/' ? '/index.html' : path
      const type = types[extname(target).toLowerCase()]
      if (!type || target.includes('/.') || !['GET', 'HEAD'].includes(req.method)) fail(404, 'Нет файла')
      const filename = realpathSync(join(root, target))
      if (!filename.startsWith(root + sep) || !statSync(filename).isFile()) fail(404, 'Нет файла')
      res.setHeader('Content-Type', type)
      createReadStream(filename)
        .on('error', () => res.destroy())
        .pipe(res)
    } catch (e) {
      res.statusCode = e.status || (e.code === 'ENOENT' ? 404 : 500)
      res.end(JSON.stringify({ error: e.status ? e.message : 'Запрос не выполнен.' }))
    }
  })
  .listen(port, '127.0.0.1', () => console.log('VELUM http://127.0.0.1:' + port))
