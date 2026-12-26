import React, { useContext, useState, useEffect } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Context, By, Mark, Avatar, Cards, Title, useData } from './ui';

function Missing() {
    return (
        <section>
            <h1>Page unavailable</h1>
            <Link to="/">Back home</Link>
        </section>
    );
}

function Home() {
    const articles = useData('articles?category=popular&limit=4'),
        people = useData('authors?limit=6');
    const { hash } = useLocation(),
        { user } = useContext(Context);

    useEffect(() => {
        if (hash && people && articles) {
            document.getElementById(hash.slice(1))?.scrollIntoView();
        }
    }, [hash, articles, people]);

    return (
        <>
            <section className="hero">
                <h1>Find your harmony in community</h1>
                <div className="actions">
                    <Link className="btn" to="/#popular">
                        Go to Articles
                    </Link>
                    {!user && (
                        <Link className="btn secondary" to="/register">
                            Register
                        </Link>
                    )}
                </div>
            </section>
            <section id="about">
                <div>
                    <h2>About us</h2>
                    <p>
                        Harmoniq is a mindful publishing platform dedicated to mental health and well-being.
                        We bring together writers, thinkers, and readers who believe that open, thoughtful
                        stories can heal, inspire, and connect. Whether you're here to share your journey or
                        learn from others — this is your space to slow down, reflect, and grow.
                    </p>
                </div>
                <img src="/18.webp" alt="Water lily" />
                <img src="/19.webp" alt="Friends at sunset" />
                <img src="/20.webp" alt="Meditation" />
            </section>
            <section id="popular">
                <Title to="/articles" label="Go to all Articles">
                    Popular Articles
                </Title>
                {articles && <Cards items={articles.items} />}
            </section>
            <section id="top">
                <Title to="/creators" label="Go to all Creators">
                    Top Creators
                </Title>
                {people && <Cards authors items={people.items} />}
            </section>
        </>
    );
}

function Catalog() {
    const [category, filter] = useState('general');

    return (
        <section className="catalog">
            <Title>Articles</Title>
            <CatalogList key={category} category={category} filter={filter} />
        </section>
    );
}

function CatalogList({ category, filter }) {
    const [count, expand] = useState(1);
    const url = 'articles?category=' + category + '&limit=6&offset=';
    const first = useData(url + 0);

    return (
        <>
            <div className="bar">
                <strong>{first?.total ?? '…'} articles</strong>
                <select aria-label="Filter" value={category} onChange={(e) => filter(e.target.value)}>
                    <option value="popular">Popular</option>
                    <option value="general">All</option>
                </select>
            </div>
            {first && (
                <>
                    <Cards items={first.items} />
                    {count === 1 && first.items.length < first.total && (
                        <button className="more" onClick={() => expand(2)}>
                            Load More
                        </button>
                    )}
                </>
            )}
            {Array.from({ length: count - 1 }, (_, i) => (
                <Chunk
                    key={i}
                    url={url + (i + 1) * 6}
                    offset={(i + 1) * 6}
                    last={i + 2 === count}
                    more={() => expand((n) => n + 1)}
                />
            ))}
        </>
    );
}

function Feed({ url, authors = false }) {
    const size = authors ? 20 : 6,
        [pages, set] = useState(1);

    return (
        <>
            {Array.from({ length: pages }, (_, i) => (
                <Chunk
                    key={i}
                    url={url + '?offset=' + i * size}
                    authors={authors}
                    last={i === pages - 1}
                    more={() => set(pages + 1)}
                    offset={i * size}
                />
            ))}
        </>
    );
}

function Chunk({ url, authors, last, more, offset }) {
    const data = useData(url);
    const { user } = useContext(Context);
    const own = user && url.startsWith('authors/' + user.id + '/articles?');
    const saved = url.startsWith('saved?');
    const ref = React.useRef();

    useEffect(() => {
        if (data && offset) {
            ref.current?.scrollIntoView();
        }
    }, [!!data]);

    return (
        data && (
            <div ref={ref}>
                {!offset && !data.items.length && (own || saved) ? (
                    <section className="empty">
                        <span aria-hidden="true">!</span>
                        <h3>Nothing found.</h3>
                        <p>{own ? 'Write your first article' : 'Save your first article'}</p>
                        <Link className="btn secondary" to={own ? '/create' : '/articles'}>
                            {own ? 'Create an article' : 'Go to articles'}
                        </Link>
                    </section>
                ) : (
                    (data.items.length > 0 || !offset) && <Cards authors={authors} items={data.items} />
                )}
                {last && offset + data.items.length < data.total && (
                    <button className="more" onClick={more}>
                        Load More
                    </button>
                )}
            </div>
        )
    );
}

function Profile({ id }) {
    const person = useData('authors/' + id),
        { user, show, api, update } = useContext(Context);
    const [tab, set] = useState('My Articles');

    if (person === false) {
        return <Missing />;
    }

    if (!person) {
        return null;
    }

    const mine = user?.id === person.id;

    async function follow() {
        if (!user) {
            return show('guest');
        }

        try {
            await api('subscriptions/' + id, person.following ? 'DELETE' : 'PUT');
            update();
        } catch {}
    }

    return (
        <section>
            {mine && <h2 className="mine">My Profile</h2>}
            <div className="profile">
                <Avatar person={person} />
                <div>
                    <h1>{person.name}</h1>
                    <p>
                        {person.count} {person.count === 1 ? 'article' : 'articles'}
                    </p>
                </div>
                {user && !mine && (
                    <button onClick={follow}>{person.following ? 'Unsubscribe' : 'Subscribe'}</button>
                )}
            </div>
            {mine && (
                <nav className="tabs">
                    {['My Articles', 'Saved Articles', 'Subscriptions'].map((t) => (
                        <button className={tab === t ? '' : 'secondary'} key={t} onClick={() => set(t)}>
                            {t}
                        </button>
                    ))}
                </nav>
            )}
            <Feed
                key={tab}
                authors={tab === 'Subscriptions'}
                url={
                    tab === 'Subscriptions'
                        ? 'subscriptions'
                        : tab === 'Saved Articles'
                          ? 'saved'
                          : 'authors/' + id + '/articles'
                }
            />
        </section>
    );
}

function Article({ id }) {
    const a = useData('articles/' + id),
        { user, api, show } = useContext(Context),
        nav = useNavigate();

    if (a === false) {
        return <Missing />;
    }

    if (!a) {
        return null;
    }

    async function remove() {
        if (confirm('Delete this article?')) {
            try {
                await api('articles/' + id, 'DELETE');
                nav('/profile');
            } catch {}
        }
    }

    return (
        <article>
            <h1>{a.title}</h1>
            <img className="cover" src={a.image} alt={a.title} />
            <div className="reading">
                <div>
                    {user?.id === a.author && (
                        <div className="actions">
                            <button onClick={() => show(a)}>Edit</button>
                            <button className="secondary" onClick={remove}>
                                Delete
                            </button>
                        </div>
                    )}
                    <div className="story">
                        {a.body.split('\n').map((line, i) => (
                            <React.Fragment key={i}>
                                {line
                                    .split(/(\*\*.+?\*\*|_.+?_)/g)
                                    .map((part, k) =>
                                        k % 2 ? (
                                            part.startsWith('*') ? (
                                                <strong key={k}>{part.slice(2, -2)}</strong>
                                            ) : (
                                                <em key={k}>{part.slice(1, -1)}</em>
                                            )
                                        ) : (
                                            part
                                        ),
                                    )}
                                <br />
                            </React.Fragment>
                        ))}
                    </div>
                </div>
                <aside>
                    <section>
                        <p>
                            <b>Author:</b> <Link to={'/authors/' + a.author}>{a.name}</Link>
                        </p>
                        <p>
                            <b>Publication date:</b> {a.date.split('-').reverse().join('.')}
                        </p>
                        <h3>You can also interested</h3>
                        {a.related.map((r) => (
                            <Link className="suggest" key={r.id} to={'/articles/' + r.id}>
                                <b>{r.title}</b>
                                <small>{r.name}</small>
                                <span>↗</span>
                            </Link>
                        ))}
                    </section>
                    <Mark full a={a} />
                </aside>
            </div>
        </article>
    );
}

export default function Page({ mode }) {
    const { id } = useParams(),
        { user } = useContext(Context);

    switch (mode) {
        case 'home':
            return <Home />;
        case 'authors':
            return (
                <section className="directory">
                    <Title>Authors</Title>
                    <Feed authors url="authors" />
                </section>
            );
        case 'profile':
        case 'profilePublic':
            return <Profile id={id ?? user.id} />;
        case 'article':
            return <Article id={id} />;
        case 'list':
            return <Catalog />;
        default:
            return <Missing />;
    }
}
