import React, { Suspense, lazy, useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import {
    BrowserRouter,
    Routes,
    Route,
    Link,
    NavLink,
    Outlet,
    useLocation,
    useNavigate,
    Navigate,
} from 'react-router-dom';
import { Context, Avatar, Loader } from './ui';
import './style.css';

const Page = lazy(() => import('./Pages'));
const Forms = lazy(() => import('./Forms'));

function Layout() {
    const [user, setUser] = useState(),
        [draft, setDraft] = useState(),
        [modal, show] = useState(),
        [busy, setBusy] = useState(0),
        [message, notify] = useState(''),
        [revision, refresh] = useState(0);
    const nav = useNavigate(),
        loc = useLocation(),
        dialog = useRef();

    function identify(person) {
        setUser(person);

        if (person) {
            localStorage.setItem('harmoniq.active', '1');
        } else {
            localStorage.removeItem('harmoniq.active');
        }
    }

    async function api(url, method = 'GET', body) {
        setBusy((n) => n + 1);

        try {
            const r = await fetch('/api/' + url, { method, body });
            const data = r.status === 204 ? null : await r.json();

            if (!r.ok) {
                if (r.status === 401 && user) {
                    identify(null);
                }

                throw Error(data.error || 'Please try again');
            }

            return data;
        } catch (e) {
            notify(e.message);

            throw e;
        } finally {
            setBusy((n) => n - 1);
        }
    }

    useEffect(() => {
        api('me')
            .then(identify)
            .catch(() => identify(null));
    }, []);

    useEffect(() => {
        if (message) {
            const t = setTimeout(() => notify(''), 4000);

            return () => clearTimeout(t);
        }
    }, [message]);

    useEffect(() => {
        show(null);

        if (loc.pathname != '/photo') {
            setDraft(null);
        }

        if (!loc.hash) {
            window.scrollTo(0, 0);
        }
    }, [loc.key]);

    useEffect(() => {
        if (modal) {
            dialog.current.showModal();
        } else {
            dialog.current.close();
        }
    }, [modal]);

    async function logout() {
        try {
            await api('logout', 'POST');
        } catch {
        } finally {
            identify(null);
            show(null);
            nav('/login');
        }
    }

    const [menu, toggle] = useState(false);

    useEffect(() => toggle(false), [loc.key]);

    const authPage = ['/login', '/register', '/photo'].includes(loc.pathname);
    const logo = (
        <Link className="logo" to="/">
            <img src="/logo.svg" alt="Harmoniq" />
        </Link>
    );
    const status = (
        <>
            {busy > 0 && <Loader />}
            {message && <div role="alert">{message}</div>}
        </>
    );

    return (
        <Context.Provider
            value={{
                user,
                identify,
                api,
                show,
                notify,
                draft,
                setDraft,
                revision,
                update: () => refresh((n) => n + 1),
                busy,
            }}
        >
            <header className={(menu ? 'open ' : '') + (authPage ? 'authHeader' : '')}>
                {logo}
                <nav>
                    {[
                        ['/', 'Home'],
                        ['/articles', 'Articles'],
                        ['/creators', 'Creators'],
                        ...(user ? [['/profile', 'My Profile']] : []),
                    ].map(([to, label]) => (
                        <NavLink key={to} to={to}>
                            {label}
                        </NavLink>
                    ))}
                </nav>
                <div className="actions">
                    {user ? (
                        <>
                            <Link to="/create" className="btn compose" onClick={() => toggle(false)}>
                                Create an article
                            </Link>
                            <button className="plain" onClick={() => show('account')}>
                                <Avatar person={user} />
                                {user.name}
                            </button>
                            <button className="plain logout" aria-label="Exit" onClick={() => show('exit')}>
                                <svg
                                    width="20"
                                    height="20"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.5"
                                >
                                    <path d="M10 3H4v18h6M9 12h12m-5-5 5 5-5 5" />
                                </svg>
                            </button>
                        </>
                    ) : (
                        <>
                            <Link to="/login">Log in</Link>
                            <Link className="btn" to="/register">
                                Join now
                            </Link>
                        </>
                    )}
                </div>
                <button
                    className="menu plain"
                    aria-label="Menu"
                    aria-expanded={menu}
                    onClick={() => toggle(!menu)}
                >
                    {menu ? '×' : '☰'}
                </button>
            </header>
            <main>
                <Suspense fallback={<Loader />}>
                    {user !== undefined && <Outlet key={loc.pathname} />}
                </Suspense>
            </main>
            <footer>
                {logo}
                <span>© 2025 Harmoniq. All rights reserved.</span>
                <nav>
                    <Link to="/articles">Articles</Link>
                    {!authPage && <Link to={user ? '/profile' : '/login'}>Account</Link>}
                </nav>
            </footer>
            {!modal && status}
            <dialog
                ref={dialog}
                className={modal === 'guest' || modal === 'exit' ? 'confirm' : ''}
                onCancel={() => show(null)}
                onClick={(e) => {
                    if (e.target === dialog.current) {
                        show(null);
                    }
                }}
            >
                <section>
                    <button aria-label="Close" className="close" onClick={() => show(null)}>
                        ×
                    </button>
                    {modal === 'exit' ? (
                        <>
                            <h2>Are you sure?</h2>
                            <p>We will miss you!</p>
                            <div>
                                <button onClick={logout}>Log out</button>
                                <button className="secondary" onClick={() => show(null)}>
                                    Cancel
                                </button>
                            </div>
                        </>
                    ) : modal === 'guest' ? (
                        <>
                            <h2>Error while saving</h2>
                            <p>
                                To save this article, you need to
                                <br /> authorize first
                            </p>
                            <div>
                                <Link className="btn secondary" to="/login">
                                    Login
                                </Link>
                                <Link className="btn" to="/register">
                                    Register
                                </Link>
                            </div>
                        </>
                    ) : (
                        modal && (
                            <Suspense fallback={<Loader />}>
                                <Forms mode={modal} />
                            </Suspense>
                        )
                    )}
                    {modal && status}
                </section>
            </dialog>
        </Context.Provider>
    );
}

function Guard({ mode }) {
    const { user, draft } = React.useContext(Context);

    if (['profile', 'create'].includes(mode) && !user) {
        return <Navigate replace to="/login" />;
    }

    if (['register', 'login', 'photo'].includes(mode) && user) {
        return <Navigate replace to="/" />;
    }

    if (mode === 'photo' && !draft) {
        return <Navigate replace to="/register" />;
    }

    return ['register', 'login', 'photo', 'create'].includes(mode) ? (
        <Forms mode={mode} />
    ) : (
        <Page mode={mode} />
    );
}

createRoot(document.getElementById('root')).render(
    <BrowserRouter>
        <Routes>
            <Route element={<Layout />}>
                {Object.entries({
                    '/': 'home',
                    articles: 'list',
                    'articles/:id': 'article',
                    creators: 'authors',
                    'authors/:id': 'profilePublic',
                    profile: 'profile',
                    register: 'register',
                    login: 'login',
                    photo: 'photo',
                    create: 'create',
                    '*': 'missing',
                }).map(([path, mode]) => (
                    <Route key={path} path={path} element={<Guard mode={mode} />} />
                ))}
            </Route>
        </Routes>
    </BrowserRouter>,
);
