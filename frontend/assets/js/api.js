/**
 * TaskBridge API helper (frontend → Laravel REST API).
 *
 * The frontend is a separate set of HTML/CSS/JS files. It talks to the Laravel backend
 * only through fetch(), using a Sanctum API token:  Authorization: Bearer <token>.
 * The token is saved after login and removed on logout or when it expires (401).
 */
(function () {
    'use strict';

    const API_URL = (window.TB_CONFIG?.API_URL || 'http://127.0.0.1:8000/api').replace(/\/$/, '');
    const TOKEN_KEY = 'tb_token';
    const USER_KEY = 'tb_user';

    /* Folder of the frontend root, relative to the current page ("" or "../"). */
    const ROOT = document.body?.dataset.root || '';

    const store = {
        get(key) { try { return window.localStorage.getItem(key); } catch (_) { return null; } },
        set(key, value) { try { window.localStorage.setItem(key, value); } catch (_) { /* storage blocked */ } },
        remove(key) { try { window.localStorage.removeItem(key); } catch (_) { /* storage blocked */ } },
    };

    const session = {
        token: () => store.get(TOKEN_KEY),
        user() { try { return JSON.parse(store.get(USER_KEY) || 'null'); } catch (_) { return null; } },
        save(token, user) { store.set(TOKEN_KEY, token); store.set(USER_KEY, JSON.stringify(user)); },
        saveUser(user) { store.set(USER_KEY, JSON.stringify(user)); },
        clear() { store.remove(TOKEN_KEY); store.remove(USER_KEY); },
        /** Page a signed-in user should land on. */
        homeFor: (user) => (user && user.role === 'admin' ? 'admin/index.html' : 'account.html'),
    };

    class ApiError extends Error {
        constructor(message, status, errors, data) {
            super(message);
            this.status = status;        // 0 = network failure
            this.errors = errors || {};  // validation errors: { field: [messages] }
            this.data = data || null;
        }
    }

    function buildUrl(path, params) {
        const url = new URL(API_URL + '/' + String(path).replace(/^\/+/, ''));
        if (params) {
            Object.entries(params).forEach(([key, value]) => {
                if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, value);
            });
        }
        return url.toString();
    }

    async function request(method, path, { params, body, silentAuth = false } = {}) {
        const headers = { Accept: 'application/json' };
        const token = session.token();
        if (token) headers.Authorization = 'Bearer ' + token;

        let payload;
        let httpMethod = method;
        if (body instanceof FormData) {
            // PHP only reads multipart bodies on POST, so PUT/PATCH are sent as POST + _method.
            if (method !== 'POST' && method !== 'GET') {
                body.set('_method', method);
                httpMethod = 'POST';
            }
            payload = body;
        } else if (body !== undefined) {
            headers['Content-Type'] = 'application/json';
            payload = JSON.stringify(body);
        }

        let response;
        try {
            response = await fetch(buildUrl(path, params), { method: httpMethod, headers, body: payload });
        } catch (networkError) {
            throw new ApiError('Cannot reach the TaskBridge API. Make sure the backend is running (php artisan serve).', 0);
        }

        let json = null;
        try { json = await response.json(); } catch (_) { /* non-JSON response */ }

        if (response.ok && json && json.success !== false) return json;

        const message = json?.message || `Request failed (${response.status}).`;

        if (response.status === 401 && !silentAuth) {
            // Token missing or expired → sign in again and come back.
            session.clear();
            const back = encodeURIComponent(window.location.pathname + window.location.search);
            window.location.href = `${ROOT}login.html?reason=expired&redirect=${back}`;
        }
        if (response.status === 403 && /suspended/i.test(message) && !silentAuth) {
            session.clear();
            window.location.href = `${ROOT}login.html?reason=suspended`;
        }

        throw new ApiError(message, response.status, json?.errors, json);
    }

    window.TB = window.TB || {};
    window.TB.ApiError = ApiError;
    window.TB.session = session;
    window.TB.root = ROOT;
    window.TB.url = (path = '') => ROOT + String(path).replace(/^\/+/, '');
    window.TB.api = {
        get: (path, params, opts = {}) => request('GET', path, { params, ...opts }),
        post: (path, body, opts = {}) => request('POST', path, { body, ...opts }),
        put: (path, body, opts = {}) => request('PUT', path, { body, ...opts }),
        patch: (path, body, opts = {}) => request('PATCH', path, { body, ...opts }),
        delete: (path, opts = {}) => request('DELETE', path, opts),
    };
})();
