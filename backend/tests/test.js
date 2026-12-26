import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import sharp from 'sharp';

process.env.NODE_ENV = 'test';
process.env.ORIGIN = 'https://harmoniq.example';
process.env.SEED = '1';
process.env.DATA_DIR = mkdtempSync(tmpdir() + '/harmoniq-');

const { default: app } = await import('../src/server.js');
const server = app.listen(0, '127.0.0.1');

await new Promise((r) => server.once('listening', r));

after(() => {
    server.close();
    rmSync(process.env.DATA_DIR, { recursive: true });
});

const photo = new Blob([
    await sharp({
        create: { width: 10, height: 10, channels: 3, background: 'red' },
    })
        .png()
        .toBuffer(),
]);

function client() {
    let cookie = '';

    return async (path, method = 'GET', status = 200, fields) => {
        const body = fields && new FormData();

        if (fields) {
            for (const [k, v] of Object.entries(fields)) {
                body.append(k, v);
            }
        }

        const res = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
            method,
            body,
            headers: { cookie },
        });
        const data = status === 204 ? await res.text() : await res.json();

        assert.equal(res.status, status, JSON.stringify(data));

        if (res.headers.has('set-cookie')) {
            const c = res.headers.get('set-cookie');

            if (status !== 204) {
                assert.match(c, /HttpOnly/);
            }

            cookie = c.split(';')[0];
        }

        return data;
    };
}

const credentials = {
    name: 'Alex',
    email: 'alex@example.org',
    password: 'abcdefgh',
};

test('Guest access, sorting, filters and pagination', async () => {
    const get = client();

    assert.equal(await get('me'), null);

    for (const path of ['saved', 'subscriptions']) {
        await get(path, 'GET', 401);
    }

    await get('articles', 'POST', 401);
    assert.equal((await get('articles?category=popular')).total, 6);
    assert.equal((await get('articles?sort=oldest')).items[0].id, 12);
    assert.equal((await get('articles/1')).related.length, 3);
    assert.equal((await get('authors')).items.length, 20);
    assert.equal((await get('authors?offset=20')).items.length, 2);
    assert.equal((await get('authors/1/articles')).total, 1);
    assert.equal((await get('authors/1')).count, 1);
    assert.deepEqual(await get('categories'), ['popular', 'general']);

    for (const path of ['articles?limit=0', 'articles?offset=-1', 'articles?sort=bad']) {
        await get(path, 'GET', 400);
    }

    for (const path of ['articles/888', 'authors/999', 'unknown']) {
        await get(path, 'GET', 404);
    }
});

test('Registration checks Origin and sets secure session cookies for HTTPS', async () => {
    const url = 'http://127.0.0.1:' + server.address().port + '/api/register';

    function register(origin) {
        const body = new FormData();

        body.set('name', 'Origin Test');
        body.set('email', 'origin@example.org');
        body.set('password', 'example123');

        return fetch(url, { method: 'POST', headers: { Origin: origin }, body });
    }

    const denied = await register('https://other.example');

    assert.equal(denied.status, 403);
    assert.equal(denied.headers.has('set-cookie'), false);

    const accepted = await register(process.env.ORIGIN);

    assert.equal(accepted.status, 201);
    assert.equal(accepted.headers.get('access-control-allow-origin'), process.env.ORIGIN);

    const cookie = accepted.headers.get('set-cookie');

    assert.match(cookie, /^sid=/);
    assert.match(cookie, /; Secure(?:;|$)/i);
    assert.match(cookie, /; HttpOnly(?:;|$)/i);
});

test('Validation and image restrictions', async () => {
    const req = client();

    for (const bad of [
        { email: 'bad' },
        { name: 'A' },
        { password: '123' },
        { photo: new Blob(['not a photo']) },
        { photo: new Blob([new Uint8Array(1050000)]) },
    ]) {
        await req('register', 'POST', 400, { ...credentials, ...bad });
    }
});

test('Registration, profile, logout and login', async () => {
    const req = client();
    const user = await req('register', 'POST', 201, { ...credentials, photo });

    assert.equal((await req('me')).id, user.id);
    assert.ok(user.avatar);
    assert.equal(user.password, undefined);
    await req('register', 'POST', 409, credentials);

    assert.equal((await req('me', 'PATCH', 200, { name: 'Mira', photo })).name, 'Mira');

    await req('logout', 'POST', 204);
    assert.equal(await req('me'), null);
    await req('login', 'POST', 401, { ...credentials, password: 'wrongpass' });
    assert.equal((await req('login', 'POST', 200, credentials)).id, user.id);
});

test('Publish, ownership, bookmarks, subscriptions and cascade', async () => {
    const a = client(),
        b = client();
    const u = await a('register', 'POST', 201, {
        ...credentials,
        email: 'a@a.io',
    });

    await b('register', 'POST', 201, { ...credentials, email: 'b@a.io' });

    const fields = {
        title: 'Hello',
        body: 'Hello '.repeat(24),
        date: '2026-02-28',
    };

    await a('articles', 'POST', 400, fields);

    for (const bad of [{ title: 'x' }, { body: 'short' }, { date: '2026-02-29' }]) {
        await a('articles', 'POST', 400, { ...fields, photo, ...bad });
    }

    const post = await a('articles', 'POST', 201, {
        ...fields,
        photo,
        author: 'fake',
    });

    assert.equal(post.author, u.id);

    const url = 'articles/' + post.id,
        key = 'bookmarks/' + post.id;

    await b(url, 'PATCH', 403, fields);
    await b(url, 'DELETE', 403);

    assert.equal((await a(url, 'PATCH', 200, { ...fields, title: 'Updated' })).title, 'Updated');

    for (const method of ['PUT', 'PUT', 'DELETE', 'PUT']) {
        await b(key, method, 204);
    }

    assert.equal((await b('saved')).total, 1);
    assert.equal((await a('saved')).total, 0);

    const sub = 'subscriptions/' + u.id;

    await a(sub, 'PUT', 400);
    await b(sub, 'PUT', 204);
    assert.equal((await b('subscriptions')).items[0].id, u.id);
    await b(sub, 'DELETE', 204);
    await a(url, 'DELETE', 204);
    assert.equal((await b('saved')).total, 0);
});

test('Public health endpoint checks database access', async () => {
    assert.deepEqual(await client()('health'), { status: 'ok' });
});
