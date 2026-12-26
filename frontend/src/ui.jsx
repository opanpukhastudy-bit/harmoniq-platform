import React, { useEffect, useState, useContext } from 'react';
import { Link } from 'react-router-dom';

export const Context = React.createContext();

export function Loader() {
    return <div className="spinner" role="status" aria-label="Loading" />;
}

export function useData(url) {
    const { api, revision } = useContext(Context);
    const [state, set] = useState({});

    useEffect(() => {
        let active = true;

        if (url) {
            api(url)
                .then((data) => {
                    if (active) {
                        set({ url, data });
                    }
                })
                .catch(() => {
                    if (active) {
                        set({ url, data: false });
                    }
                });
        }

        return () => {
            active = false;
        };
    }, [url, revision]);

    return state.url === url ? state.data : null;
}

export function Avatar({ person: p }) {
    return p.avatar ? (
        <img className="avatar" alt={p.name} src={p.avatar} />
    ) : (
        <span className="avatar">{p.name[0]}</span>
    );
}

export function By({ a }) {
    return (
        <Link className="by" to={'/authors/' + a.author}>
            <Avatar person={a} />
            {a.name}
        </Link>
    );
}

export function Mark({ a, full }) {
    const { user, api, show, update } = useContext(Context);
    const [pending, set] = useState(false);

    async function save() {
        if (!user) {
            return show('guest');
        }

        set(true);

        try {
            await api('bookmarks/' + a.id, a.saved ? 'DELETE' : 'PUT');
            update();
        } catch {
        } finally {
            set(false);
        }
    }

    return (
        <button
            aria-label={a.saved ? 'Remove bookmark' : 'Save'}
            disabled={pending}
            className={'mark ' + (a.saved ? 'saved' : '')}
            onClick={save}
        >
            {full && (a.saved ? 'Saved ' : 'Save ')}
            <svg width="20" height="22" viewBox="0 0 20 22">
                <path
                    d="M3 2H17V20L10 15L3 20Z"
                    stroke="currentColor"
                    fill={a.saved ? 'currentColor' : 'none'}
                    strokeWidth="1.6"
                />
            </svg>
        </button>
    );
}

export function Cards({ items, authors }) {
    if (!items.length) {
        return <p>No {authors ? 'authors' : 'articles'} yet.</p>;
    }

    return (
        <ul className={authors ? 'people' : 'cards'}>
            {items.map((a) => (
                <li key={a.id}>
                    {authors ? (
                        <Link to={'/authors/' + a.id}>
                            <Avatar person={a} />
                            {a.name}
                        </Link>
                    ) : (
                        <>
                            <Link to={'/articles/' + a.id}>
                                <img loading="lazy" className="cover" src={a.image} alt={a.title} />
                            </Link>
                            <By a={a} />
                            <h3>{a.title}</h3>
                            <p>
                                {a.body.replace(/[*_]/g, '').slice(0, 120)}
                                {a.body.length > 120 ? '…' : ''}
                            </p>
                            <div className="actions">
                                <Link className="btn secondary" to={'/articles/' + a.id}>
                                    Learn more
                                </Link>
                                <Mark a={a} />
                            </div>
                        </>
                    )}
                </li>
            ))}
        </ul>
    );
}

export function Title({ children, to, label }) {
    return (
        <div className="bar">
            <h2>{children}</h2>
            {to && <Link to={to}>{label} ↗</Link>}
        </div>
    );
}
