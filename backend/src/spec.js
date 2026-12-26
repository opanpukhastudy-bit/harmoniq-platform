const paths = {
    '/health': {
        get: {
            summary: 'Check API and SQLite availability',
            security: [],
            responses: {
                200: { description: 'Database is readable' },
                503: { description: 'Database unavailable' },
            },
        },
    },
};
const str = (minLength, maxLength) => ({
    type: 'string',
    minLength,
    maxLength,
});
const photo = {
    type: 'string',
    format: 'binary',
    description: 'JPEG, PNG or WebP ≤ 1 MiB',
};
const login = {
    email: { ...str(3, 64), format: 'email' },
    password: { ...str(8, 64), format: 'password' },
};
const profile = { name: str(2, 32), photo };
const post = {
    title: str(3, 48),
    body: str(100, 4000),
    date: { type: 'string', format: 'date' },
    photo,
};
const number = { type: 'integer' },
    string = { type: 'string' };
const object = (properties) => ({ type: 'object', properties });
const author = object({
    id: number,
    name: string,
    avatar: { ...string, nullable: true },
    count: number,
    following: number,
});
const item = object({
    id: number,
    author: number,
    name: string,
    avatar: { ...string, nullable: true },
    title: string,
    body: string,
    date: string,
    image: string,
    saved: number,
    score: number,
});
const array = (items) => ({ type: 'array', items });
const json = (schema) => ({ 'application/json': { schema } });

function add(method, path, summary, result, secure = false, fields = null, page = false) {
    const code = !result ? 204 : method === 'post' && path !== '/login' ? 201 : 200;
    const parameters = [];

    if (path.includes('{id}')) {
        parameters.push({ name: 'id', in: 'path', required: true, schema: number });
    }

    if (page) {
        for (const name of ['limit', 'offset']) {
            parameters.push({
                name,
                in: 'query',
                schema: {
                    ...number,
                    minimum: name === 'limit' ? 1 : 0,
                    ...(name === 'limit'
                        ? { maximum: 50, default: result === author ? 20 : 6 }
                        : { default: 0 }),
                },
            });
        }

        if (result === item) {
            for (const [name, values] of Object.entries({
                category: ['general', 'popular'],
                sort: ['newest', 'oldest', 'popular'],
            })) {
                parameters.push({
                    name,
                    in: 'query',
                    schema: { type: 'string', enum: values },
                });
            }
        }

        result = object({ total: number, items: array(result) });
    }

    const responses = {
        [code]: {
            description: summary,
            ...(result ? { content: json(result) } : {}),
        },
    };

    for (const [status, description] of Object.entries({
        400: 'Invalid fields, pagination or file',
        401: 'Session required',
        403: 'Wrong owner or origin',
        404: 'Record not found',
        409: 'Duplicate email',
        500: 'Server error',
    })) {
        responses[status] = {
            description,
            content: json(object({ error: string })),
        };
    }

    const op = {
        summary,
        parameters,
        responses,
        security: secure ? [{ session: [] }] : [],
    };

    if (fields) {
        op.requestBody = {
            required: true,
            content: {
                'multipart/form-data': {
                    schema: {
                        ...object(fields),
                        required: Object.keys(fields).filter((k) => k !== 'photo' || path === '/articles'),
                    },
                },
            },
        };
    }

    paths[path] ??= {};
    paths[path][method] = op;
}

add('post', '/register', 'Create account and set session cookie', author, false, {
    ...profile,
    ...login,
});

add('post', '/login', 'Start session', author, false, login);
add('post', '/logout', 'Revoke session');
add('get', '/me', 'Current user or null', { ...author, nullable: true });
add('patch', '/me', 'Update profile', author, true, profile);
add('get', '/authors/{id}', 'Public profile', author);

for (const route of ['authors', 'subscriptions', 'articles', 'authors/{id}/articles', 'saved']) {
    add(
        'get',
        '/' + route,
        'List ' + route,
        ['authors', 'subscriptions'].includes(route) ? author : item,
        ['subscriptions', 'saved'].includes(route),
        null,
        true,
    );
}

add('get', '/categories', 'Article categories', array(string));

add(
    'get',
    '/articles/{id}',
    'Read with three suggestions',
    object({ ...item.properties, related: array(item) }),
);

add('post', '/articles', 'Publish as current user', item, true, post);
add('patch', '/articles/{id}', 'Replace article fields, optionally photo', item, true, post);
add('delete', '/articles/{id}', 'Delete own article', null, true);

for (const t of ['subscriptions', 'bookmarks']) {
    for (const m of ['put', 'delete']) {
        add(m, '/' + t + '/{id}', (m === 'put' ? 'Add to ' : 'Remove from ') + t, null, true);
    }
}

export const spec = {
    openapi: '3.0.3',
    info: {
        title: 'Harmoniq API',
        version: '1.0.0',
        description:
            'Popular ranks articles with at least one save by bookmarks. Creators are ranked by total saves. ID is an author for subscriptions and an article for bookmarks.',
    },
    servers: [{ url: '/api' }],
    components: {
        securitySchemes: { session: { type: 'apiKey', in: 'cookie', name: 'sid' } },
    },
    paths,
};
