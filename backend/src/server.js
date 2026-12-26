import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cookie from 'cookie-parser';
import multer from 'multer';
import sharp from 'sharp';
import { DatabaseSync } from 'node:sqlite';
import { drizzle } from 'drizzle-orm/sqlite-proxy';
import { sqliteTable, integer, text } from 'drizzle-orm/sqlite-core';
import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import swagger from 'swagger-ui-express';
import { spec } from './spec.js';
import { seed } from './seed.js';

const dir = process.env.DATA_DIR || 'data';

mkdirSync(dir + '/images', { recursive: true });

const db = new DatabaseSync(dir + '/app.sqlite');

db.exec(readFileSync('backend/schema.sql', 'utf8'));

const orm = drizzle(async (sql, params, method) => {
    const stmt = db.prepare(sql);

    stmt.setReturnArrays(true);

    return { rows: stmt[method](...params) };
});
const users = sqliteTable('users', {
    id: integer().primaryKey(),
    name: text(),
    email: text(),
    password: text(),
    avatar: text(),
});
const one = (sql, ...args) => db.prepare(sql).get(...args);
const run = (sql, ...args) => db.prepare(sql).run(...args);
const all = (sql, ...args) => db.prepare(sql).all(...args);

if (!one('SELECT id FROM users') && process.env.SEED !== '0') {
    seed(db);
}

const app = express();
const origin = process.env.ORIGIN || 'http://localhost:3001';

app.disable('x-powered-by');
app.use(cors({ origin, credentials: true }), cookie());
app.use('/docs', swagger.serve, swagger.setup(spec));
app.get('/openapi.json', (req, res) => res.json(spec));
app.use('/images', express.static(dir + '/images', { fallthrough: false }));

function check(value, message = 'Invalid input', status = 400) {
    if (!value) {
        throw Object.assign(new Error(message), { status });
    }

    return value;
}

const hash = (t) => createHash('sha256').update(t).digest('hex');
const random = () => randomBytes(32).toString('hex');
const derive = promisify(scrypt);
const upload = multer({
    limits: { fileSize: 1048576, fields: 8, files: 1, fieldSize: 20000 },
}).single('photo');

async function photo(req, previous) {
    if (!req.file) {
        return previous;
    }

    const file = '/images/' + random() + '.webp';

    try {
        const img = sharp(req.file.buffer, { limitInputPixels: 24000000 });

        check(['png', 'jpeg', 'webp'].includes((await img.metadata()).format));

        await img
            .rotate()
            .resize({
                width: 1600,
                height: 1600,
                fit: 'inside',
                withoutEnlargement: true,
            })
            .webp()
            .toFile(dir + file);

        return file;
    } catch {
        check(false, 'Use a valid JPEG, WebP or PNG up to 1 MB');
    }
}

const api = express.Router();

app.use('/api', api);

api.get('/health', (req, res) => {
    res.set('Cache-Control', 'no-store');

    try {
        one('SELECT id FROM users LIMIT 1');
    } catch {
        return res.status(503).json({ status: 'unavailable' });
    }

    res.json({ status: 'ok' });
});

api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');

    if (req.method !== 'GET' && req.headers.origin) {
        check([origin, 'http://127.0.0.1:3001'].includes(req.headers.origin), 'Origin denied', 403);
    }

    req.token = hash(req.cookies.sid || '');

    req.uid = one('SELECT user FROM sessions WHERE token=? AND expires>?', req.token, Date.now())?.user ?? 0;

    next();
});

function auth(req, res, next) {
    check(req.uid, 'Please log in', 401);
    next();
}

function field(x, min, max, key) {
    const v = typeof x === 'string' ? x.trim() : '';

    check(
        [...v].length >= min && [...v].length <= max,
        key + ' must contain ' + min + '–' + max + ' characters',
    );

    return v;
}

const nameOf = (b) => field(b?.name, 2, 32, 'Name');
const profile = (id, uid) =>
    check(
        one(
            `SELECT id,name,avatar,(SELECT count(*) FROM articles WHERE author=u.id) count,
 EXISTS(SELECT 1 FROM subscriptions WHERE user=? AND author=u.id) following FROM users u WHERE id=?`,
            uid,
            id,
        ),
        'Author not found',
        404,
    );

function session(req, res, id) {
    const token = random(),
        ttl = 7 * 86400000;

    run('DELETE FROM sessions WHERE token=? OR expires<=?', req.token, Date.now());

    run('INSERT INTO sessions VALUES(?,?,?)', hash(token), id, Date.now() + ttl);

    res.cookie('sid', token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: origin.startsWith('https:'),
        maxAge: ttl,
    }).json(profile(id, id));
}

function credentials(req, res, next) {
    const { email, password } = req.body || {};

    check(
        typeof email === 'string' && email.length <= 64 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
        'Invalid email',
    );

    check(
        typeof password === 'string' && password.length >= 8 && password.length <= 64,
        'Password must be 8–64 characters',
    );

    req.account = one('SELECT id,password FROM users WHERE email=?', email);
    next();
}

api.post('/register', upload, credentials, async (req, res) => {
    check(!req.account, 'Email already taken', 409);

    const name = nameOf(req.body),
        salt = random();
    const password = salt + ':' + (await derive(req.body.password, salt, 64)).toString('hex');
    const avatar = await photo(req, null);
    const { id } = await orm
        .insert(users)
        .values({ name, password, email: req.body.email, avatar })
        .returning({ id: users.id })
        .get();

    session(req, res.status(201), id);
});

api.post('/login', upload, credentials, async (req, res) => {
    const [salt, key] = req.account?.password?.split(':') || ['dummy', null];
    const actual = await derive(req.body.password, salt, 64);

    check(key && timingSafeEqual(actual, Buffer.from(key, 'hex')), 'Invalid email or password', 401);

    session(req, res, req.account.id);
});

api.post('/logout', (req, res) => {
    run('DELETE FROM sessions WHERE token=?', req.token);
    res.clearCookie('sid').sendStatus(204);
});

api.get('/me', (req, res) => res.json(req.uid ? profile(req.uid, req.uid) : null));

api.patch('/me', auth, upload, async (req, res) => {
    const old = profile(req.uid, req.uid);

    run(
        'UPDATE users SET name=?,avatar=? WHERE id=?',
        nameOf(req.body),
        await photo(req, old.avatar),
        req.uid,
    );

    res.json(profile(req.uid, req.uid));
});

api.get('/authors/:id', (req, res) => res.json(profile(req.params.id, req.uid)));

function page(req, res, sql, args, order, size) {
    const offset = Number(req.query.offset ?? 0),
        limit = Number(req.query.limit ?? size);

    check(
        Number.isSafeInteger(offset) && offset >= 0 && Number.isInteger(limit) && limit > 0 && limit <= 50,
        'Invalid pagination',
    );

    const total = one('SELECT count(*) n FROM (' + sql + ')', ...args).n;

    res.json({
        total,
        items: all(sql + ' ORDER BY ' + order + ' LIMIT ? OFFSET ?', ...args, limit, offset),
    });
}

api.get(['/authors', '/subscriptions'], (req, res) => {
    const sub = req.path === '/subscriptions';

    if (sub) {
        check(req.uid, 'Please log in', 401);
    }

    page(
        req,
        res,
        `SELECT id,name,avatar,(SELECT count(*) FROM articles WHERE author=u.id) count,
 (SELECT count(*) FROM bookmarks b JOIN articles a ON a.id=b.article WHERE a.author=u.id) score FROM users u` +
            (sub ? ' WHERE id IN (SELECT author FROM subscriptions WHERE user=?)' : ''),
        sub ? [req.uid] : [],
        'score DESC,count DESC,id',
        20,
    );
});

const select = `SELECT a.*,u.name,u.avatar,(SELECT count(*) FROM bookmarks WHERE article=a.id) score,
 EXISTS(SELECT 1 FROM bookmarks WHERE article=a.id AND user=?) saved FROM articles a JOIN users u ON u.id=a.author`;

api.get('/categories', (req, res) => res.json(['popular', 'general']));

api.get(['/articles', '/authors/:id/articles', '/saved'], (req, res) => {
    const { category = 'general', sort = 'newest' } = req.query;
    const args = [req.uid];
    let sql = select + ' WHERE 1';

    if (req.params.id) {
        profile(req.params.id, req.uid);
        sql += ' AND a.author=?';
        args.push(req.params.id);
    }

    if (req.path === '/saved') {
        check(req.uid, 'Please log in', 401);
        sql += ' AND saved=1';
    }

    check(['popular', 'general'].includes(category) && ['oldest', 'newest', 'popular'].includes(sort));

    if (category === 'popular') {
        sql += ' AND score>0';
    }

    page(
        req,
        res,
        sql,
        args,
        category === 'popular' || sort === 'popular'
            ? 'score DESC,date DESC,a.id DESC'
            : sort === 'oldest'
              ? 'date,a.id'
              : 'date DESC,a.id DESC',
        6,
    );
});

const article = (id, uid) => check(one(select + ' WHERE a.id=?', uid, id), 'Article not found', 404);

api.get('/articles/:id', (req, res) => {
    const item = article(req.params.id, req.uid);

    res.json({
        ...item,
        related: all(select + ' WHERE a.id<>? ORDER BY random() LIMIT 3', req.uid, item.id),
    });
});

function owner(req, res, next) {
    req.item = article(req.params.id, req.uid);

    check(req.uid === req.item.author, 'Only the author can change this article', 403);

    next();
}

async function publish(req, res) {
    const { date } = req.body || {};
    const title = field(req.body?.title, 3, 48, 'Title'),
        body = field(req.body?.body, 100, 4000, 'Body');

    check(
        /^\d{4}-\d\d-\d\d$/.test(date) &&
            Number.isFinite(Date.parse(date)) &&
            new Date(date).toISOString().slice(0, 10) === date,
        'Invalid date',
    );

    const image = check(await photo(req, req.item?.image), 'Photo required');
    let id = req.item?.id;

    if (id) {
        run('UPDATE articles SET title=?,body=?,date=?,image=? WHERE id=?', title, body, date, image, id);
    } else {
        id = run(
            'INSERT INTO articles(title,body,date,image,author) VALUES(?,?,?,?,?)',
            title,
            body,
            date,
            image,
            req.uid,
        ).lastInsertRowid;

        res.status(201);
    }

    res.json(article(id, req.uid));
}

api.post('/articles', auth, upload, publish);
api.patch('/articles/:id', auth, owner, upload, publish);

api.delete('/articles/:id', auth, owner, (req, res) => {
    run('DELETE FROM articles WHERE id=?', req.item.id);
    res.sendStatus(204);
});

for (const [table, column, lookup] of [
    ['bookmarks', 'article', article],
    ['subscriptions', 'author', profile],
]) {
    for (const method of ['put', 'delete']) {
        api[method]('/' + table + '/:id', auth, (req, res) => {
            const id = lookup(req.params.id, req.uid).id;

            check(table !== 'subscriptions' || id !== req.uid, 'Cannot follow yourself');

            run(
                method === 'put'
                    ? 'INSERT OR IGNORE INTO ' + table + ' VALUES(?,?)'
                    : 'DELETE FROM ' + table + ' WHERE user=? AND ' + column + '=?',
                req.uid,
                id,
            );

            res.sendStatus(204);
        });
    }
}

api.use((req, res) => res.status(404).json({ error: 'Unknown endpoint' }));
app.use(express.static('frontend/dist'));
app.get('/{*path}', (req, res) => res.sendFile(resolve('frontend/dist/index.html')));

app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        return res.status(400).json({ error: 'One photo up to 1 MB allowed' });
    }

    if (err.message.includes('UNIQUE constraint')) {
        return res.status(409).json({ error: 'Already exists' });
    }

    res.status(err.status || 500).json({ error: err.status ? err.message : 'Server error' });
});

export default app;

if (process.env.NODE_ENV !== 'test') {
    app.listen(Number(process.env.PORT) || 3001, () => console.log('Harmoniq • ' + origin));
}
