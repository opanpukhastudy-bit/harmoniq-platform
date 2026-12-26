import React, { useState, useContext, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Context } from './ui';

function Eye({ visible, toggle, label }) {
    return (
        <button
            type="button"
            className="eye"
            aria-label={(visible ? 'Hide ' : 'Show ') + label}
            aria-pressed={visible}
            onClick={toggle}
        >
            <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
            >
                <path d="M2 12Q12 -3 22 12Q12 27 2 12Z" />
                <circle cx="12" cy="12" r="3.3" />
                {!visible && <path d="M3 3L21 21" />}
            </svg>
        </button>
    );
}

export default function Forms({ mode }) {
    const { api, user, draft, setDraft, identify, show, notify, update, busy } = useContext(Context);
    const nav = useNavigate(),
        area = useRef(),
        [preview, set] = useState(),
        [pass, password] = useState('');
    const edit = mode?.id,
        post = edit || mode === 'create',
        account = mode === 'account',
        reg = mode === 'register',
        login = mode === 'login';
    const today = new Date();
    const date = new Date(today - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

    useEffect(
        () => () => {
            if (preview) {
                URL.revokeObjectURL(preview);
            }
        },
        [preview],
    );

    function format(symbol) {
        const el = area.current,
            start = el.selectionStart,
            end = el.selectionEnd;

        el.setRangeText(symbol + el.value.slice(start, end) + symbol, start, end, 'select');
        el.focus();
    }

    async function submit(e) {
        e.preventDefault();

        const data = new FormData(e.target);

        if (reg) {
            data.delete('repeat');
            setDraft(data);
            nav('/photo');

            return;
        }

        if (mode === 'photo') {
            for (const [k, v] of draft) {
                data.set(k, v);
            }
        }

        try {
            if (post) {
                const a = await api(edit ? 'articles/' + edit : 'articles', edit ? 'PATCH' : 'POST', data);

                show(null);
                update();
                nav('/articles/' + a.id);
                notify(edit ? 'Changes saved' : 'Article published');
            } else {
                const result = await api(
                    account ? 'me' : login ? 'login' : 'register',
                    account ? 'PATCH' : 'POST',
                    data,
                );

                identify(result);
                show(null);
                update();

                if (!account) {
                    nav('/');
                } else {
                    notify('Profile saved');
                }
            }
        } catch {}
    }

    const [repeat, see] = useState(false);
    const current = preview || mode.image || (account && user.avatar);
    const [visible, reveal] = useState(false);
    const [errors, mark] = useState({});

    function sync(e) {
        const input = e.target;

        mark((prev) => ({ ...prev, [input.name]: input.validationMessage }));
    }

    return (
        <form
            onInvalid={sync}
            onInput={(e) => {
                if (errors[e.target.name]) {
                    sync(e);
                }
            }}
            className={post ? (edit ? 'publish' : 'publish composer') : 'account ' + mode}
            onSubmit={submit}
        >
            <h1>
                {edit
                    ? 'Edit article'
                    : {
                          create: 'Create an article',
                          login: 'Login',
                          register: 'Register',
                          photo: 'Upload your photo',
                          account: 'Edit profile',
                      }[mode]}
            </h1>
            {mode === 'photo' && (
                <Link className="close" aria-label="Close" to="/register">
                    ×
                </Link>
            )}
            {reg && (
                <p>
                    Join our community of mindfulness
                    <br /> and wellbeing!
                </p>
            )}
            {(reg || account) && (
                <label>
                    Enter your name
                    <input
                        placeholder="Max"
                        name="name"
                        required
                        minLength="2"
                        maxLength="32"
                        pattern=".*\S.*"
                        defaultValue={user?.name}
                    />
                    {errors.name && <small role="note">{errors.name}</small>}
                </label>
            )}
            {(reg || login) && (
                <>
                    <label>
                        Enter your email address
                        <input
                            placeholder="email@gmail.com"
                            name="email"
                            type="email"
                            required
                            maxLength="64"
                            pattern=".+@.+\..+"
                        />
                        {errors.email && <small role="note">{errors.email}</small>}
                    </label>
                    <label>
                        {reg ? 'Create a strong password' : 'Enter a password'}
                        <span className="secret">
                            <input
                                placeholder="*********"
                                name="password"
                                type={visible ? 'text' : 'password'}
                                required
                                minLength="8"
                                maxLength="64"
                                onChange={(e) => {
                                    password(e.target.value);

                                    if (reg) {
                                        const r = e.target.form.elements.repeat;

                                        r.setCustomValidity(
                                            r.value === e.target.value ? '' : 'Passwords must match',
                                        );
                                    }
                                }}
                            />
                            <Eye visible={visible} label="password" toggle={() => reveal(!visible)} />
                        </span>
                        {errors.password && <small role="note">{errors.password}</small>}
                    </label>
                    {reg && (
                        <>
                            {pass && (
                                <progress
                                    max="4"
                                    value={
                                        pass.length
                                            ? 1 +
                                              Number(pass.length >= 8) +
                                              Number(/\d/.test(pass)) +
                                              Number(/[^a-z0-9]/i.test(pass))
                                            : 0
                                    }
                                />
                            )}
                            <label>
                                Repeat your password
                                <span className="secret">
                                    <input
                                        placeholder="*********"
                                        name="repeat"
                                        required
                                        type={repeat ? 'text' : 'password'}
                                        onChange={(e) =>
                                            e.target.setCustomValidity(
                                                e.target.value === pass ? '' : 'Passwords must match',
                                            )
                                        }
                                    />
                                    <Eye
                                        visible={repeat}
                                        label="repeated password"
                                        toggle={() => see(!repeat)}
                                    />
                                </span>
                                {errors.repeat && <small role="note">{errors.repeat}</small>}
                            </label>
                        </>
                    )}
                </>
            )}
            {post && (
                <>
                    <label className="headline">
                        Title
                        <input
                            placeholder="Enter the title"
                            name="title"
                            autoComplete="off"
                            required
                            minLength="3"
                            maxLength="48"
                            defaultValue={mode.title}
                        />
                        {errors.title && <small role="note">{errors.title}</small>}
                    </label>
                    {edit && (
                        <div className="actions formatting">
                            <button type="button" aria-label="Bold" onClick={() => format('**')}>
                                <b>B</b>
                            </button>
                            <button type="button" aria-label="Italic" onClick={() => format('_')}>
                                <i>I</i>
                            </button>
                        </div>
                    )}
                    <label className="bodyField">
                        <span className="sr">Article text (100–4000 characters)</span>
                        <textarea
                            ref={area}
                            onKeyDown={(e) => {
                                if ((e.ctrlKey || e.metaKey) && ['b', 'i'].includes(e.key.toLowerCase())) {
                                    e.preventDefault();
                                    format(e.key.toLowerCase() === 'b' ? '**' : '_');
                                }
                            }}
                            onInput={(e) => {
                                if (!edit) {
                                    const t = e.currentTarget;

                                    t.style.height = 'auto';
                                    t.style.height = t.scrollHeight + 2 + 'px';
                                }
                            }}
                            required
                            rows="8"
                            minLength="100"
                            maxLength="4000"
                            placeholder="Enter a text"
                            name="body"
                            defaultValue={mode.body}
                        />
                        {errors.body && <small role="note">{errors.body}</small>}
                    </label>
                    {edit ? (
                        <label>
                            Publication date
                            <input type="date" name="date" defaultValue={mode.date || date} required />
                            {errors.date && <small role="note">{errors.date}</small>}
                        </label>
                    ) : (
                        <label className="publicationDate">
                            Publication date
                            <input type="date" name="date" defaultValue={date} required />
                            {errors.date && <small role="note">{errors.date}</small>}
                        </label>
                    )}
                </>
            )}
            {!reg && !login && (
                <>
                    <label className={'upload' + (current ? ' filled' : '')}>
                        {current ? (
                            <img src={current} alt="Preview" />
                        ) : (
                            <svg
                                width="54%"
                                viewBox="0 0 80 68"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                            >
                                <path d="M18 15Q22 15 25 9L28 5Q30 2 35 2H45Q50 2 52 5L55 9Q58 15 62 15H68Q78 15 78 25V55Q78 65 68 65H12Q2 65 2 55V25Q2 15 12 15Z" />
                                <circle cx="40" cy="38" r="14" />
                            </svg>
                        )}
                        <input
                            aria-label="Upload photo"
                            type="file"
                            name="photo"
                            accept="image/png,image/jpeg,image/webp"
                            required={!account && !edit}
                            onChange={(e) => {
                                const f = e.target.files[0];

                                e.target.setCustomValidity(f && f.size > 1048576 ? 'Maximum 1 MB' : '');

                                mark((prev) => ({
                                    ...prev,
                                    photo: e.target.validationMessage,
                                }));

                                set(f && f.size <= 1048576 ? URL.createObjectURL(f) : null);
                            }}
                        />
                    </label>
                    {errors.photo && <small role="note">{errors.photo}</small>}
                </>
            )}
            <button className="submit" disabled={busy > 0 || (mode === 'photo' && !preview)}>
                {reg ? 'Create account' : login ? 'Login' : mode === 'create' ? 'Publish Article' : 'Save'}
            </button>
            {reg ? (
                <span>
                    Already have an account? <Link to="/login">Log in</Link>
                </span>
            ) : login ? (
                <span>
                    Don’t have an account? <Link to="/register">Register</Link>
                </span>
            ) : null}
        </form>
    );
}
