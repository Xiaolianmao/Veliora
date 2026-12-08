/* ==========================================================================
   光屿 电视版 —— 遥控器交互层
   底层数据完全复用主项目：
     - 豆瓣推荐:  fetchDoubanData()          (js/douban.js)
     - 搜索/详情:  fetch('/api/search'|'/api/detail')  (js/api.js 拦截)
     - 代理鉴权:  window.ProxyAuth            (js/proxy-auth.js)
     - 密码校验:  isPasswordProtected / isPasswordVerified / verifyPassword (js/password.js)
     - 播放:      跳转 player.html            (js/player.js)
   本文件只负责「可用遥控器操作」的 UI。
   ========================================================================== */
(function () {
    'use strict';

    // ---------- 全局状态 ----------
    const state = {
        view: 'home',              // home | discover | search | detail | settings | history
        query: '',
        detail: null,              // { title, results:[搜索结果...], selectedIdx, episodes:[], videoInfo }
        discover: { form: '电影', genre: '', country: '', sort: 'U', tags: [], pageStart: 0, delMode: false,
                    loading: false, done: false, seen: new Set() },
        homeStale: false,          // 设置里改了影响首页的开关后置位
    };
    const PROXY = (typeof PROXY_URL !== 'undefined') ? PROXY_URL : '/proxy/';
    let epReversed = localStorage.getItem('episodesReversed') === 'true';

    const esc = s => String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

    // ---------- 统一图标（Material Design Icons 内联 SVG，随文字颜色，替代零散 emoji/字符） ----------
    const ICON_PATHS = {
        search: 'M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
        settings: 'M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z',
        history: 'M13 3a9 9 0 0 0-9 9H1l3.89 3.89.07.14L9 12H6a7 7 0 1 1 7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42A8.96 8.96 0 0 0 13 21a9 9 0 0 0 0-18zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z',
        play: 'M8 5v14l11-7z',
        info: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z',
        copy: 'M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z',
        del: 'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z',
        add: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
        check: 'M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
        close: 'M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
        backspace: 'M22 3H7c-.69 0-1.23.35-1.59.88L0 12l5.41 8.11c.36.53.9.89 1.59.89h15c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-3 12.59L17.59 17 14 13.41 10.41 17 9 15.59 12.59 12 9 8.41 10.41 7 14 10.59 17.59 7 19 8.41 15.41 12 19 15.59z',
        download: 'M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z',
        upload: 'M9 16h6v-6h4l-7-7-7 7h4v6zm-4 2h14v2H5v-2z',
        arrowUp: 'M4 12l1.41 1.41L11 7.83V20h2V7.83l5.58 5.59L20 12l-8-8-8 8z',
        arrowDown: 'M20 12l-1.41-1.41L13 16.17V4h-2v12.17l-5.58-5.59L4 12l8 8 8-8z',
    };
    function icon(name) {
        const d = ICON_PATHS[name];
        return d ? `<svg class="mi" viewBox="0 0 24 24"><path d="${d}"/></svg>` : '';
    }

    // ---------- 本地存储门面（键名/格式与主项目完全一致） ----------
    const store = {
        get(k, d) {
            try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; }
            catch (e) { return d; }
        },
        set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    };

    // 若某个源的站点关掉了搜索接口（`ac=videolist&wd=` 不回 JSON），把它的 key 填进这里，
    // 会从默认值与已选列表中剔除，避免每次搜索都白等一次超时；源本身保留，仍可手动勾选。
    const SEARCH_DEAD_SOURCES = [];

    // 首次使用初始化默认值（与上游 app.js 行为一致）
    function initDefaults() {
        // 剔除已知搜索失效的源，已装机用户清一次（只做一次，不动其他选择）
        if (!localStorage.getItem('deadSourcesCleaned_v1')) {
            const sel = store.get('selectedAPIs', null);
            if (Array.isArray(sel) && SEARCH_DEAD_SOURCES.length) {
                const kept = sel.filter(k => !SEARCH_DEAD_SOURCES.includes(k));
                if (kept.length && kept.length !== sel.length) store.set('selectedAPIs', kept);
            }
            localStorage.setItem('deadSourcesCleaned_v1', '1');
        }
        if (localStorage.getItem('hasInitializedDefaults')) return;
        store.set('selectedAPIs', []);   // 默认无内置源，用户在「设置」中自行添加
        localStorage.setItem('yellowFilterEnabled', 'true');
        localStorage.setItem(PLAYER_CONFIG.adFilteringStorage, 'true');
        localStorage.setItem('doubanEnabled', 'true');
        localStorage.setItem('hasInitializedDefaults', 'true');
    }

    function getCustomAPIs() { return store.get('customAPIs', []); }
    function getSelected() {
        const sel = store.get('selectedAPIs', null);
        if (Array.isArray(sel)) return sel;
        return Object.keys(window.API_SITES || {}).filter(k => k !== 'custom' && !API_SITES[k].adult);
    }
    function setSelected(list) { store.set('selectedAPIs', list); }

    // 图片经后端代理加载（规避豆瓣/采集源的防盗链 418 与跨域），带上密码鉴权。
    // 同一张图复用同一 URL（缓存 8 分钟内有效，服务端时间戳窗口为 10 分钟），
    // 否则 Billboard 焦点跟随时每次都会重新下载。
    const imgUrlCache = new Map();
    function proxyImg(u) {
        if (!u) return '';
        if(location.hostname.endsWith('.github.io')){try{const parsed=new URL(u);if(parsed.protocol==='https:')return parsed.href;}catch(e){}return '';}
        const hit = imgUrlCache.get(u);
        if (hit && Date.now() - hit.ts < 8 * 60 * 1000) return hit.url;
        const hash = (window.__ENV__ && window.__ENV__.PASSWORD) || '';
        const url = PROXY + encodeURIComponent(u) + '?auth=' + encodeURIComponent(hash) + '&t=' + Date.now();
        imgUrlCache.set(u, { url, ts: Date.now() });
        return url;
    }

    // 可用采集源（selectedAPIs 中的内置源 + custom_N 自定义源）
    function getSources() {
        const customs = getCustomAPIs();
        return getSelected().filter(k =>
            k.startsWith('custom_') ? !!customs[parseInt(k.slice(7), 10)]
                                    : (window.API_SITES && window.API_SITES[k] && k !== 'custom'));
    }

    // 已选源中是否含成人源（含自定义 isAdult 源）
    function hasAdultSelected() {
        const customs = getCustomAPIs();
        return getSelected().some(k =>
            k.startsWith('custom_') ? !!(customs[parseInt(k.slice(7), 10)] || {}).isAdult
                                    : !!((window.API_SITES || {})[k] || {}).adult);
    }
    // 与上游一致：选中成人源时强制关闭黄色过滤
    function syncYellowFilterWithAdult() {
        if (hasAdultSelected()) localStorage.setItem('yellowFilterEnabled', 'false');
    }

    // ============================================================
    //  1. 空间导航引擎（基于几何最近邻，适配任意布局）
    // ============================================================
    let current = null;
    let overlayEl = null;   // 弹层（密码/输入/选项）打开时，焦点限制在弹层内

    // offsetParent 与 getBoundingClientRect 都会触发强制布局，首页有 70+ 张卡时一遍就要几毫秒。
    // 这里一次遍历同时拿到可见性与位置，几何导航直接复用这批 rect，避免同一次按键读两遍。
    function canFocus(el) {
        if(!el||!el.isConnected||el.offsetParent===null||el.disabled||el.getAttribute('aria-disabled')==='true'||el.closest('[hidden],[inert]'))return false;
        const root=overlayEl||document.querySelector('.tv-view.active');
        return overlayEl?overlayEl.contains(el):(!root||root.contains(el)||!!el.closest('#topbar'));
    }
    function focusableRects() {
        const root = overlayEl || document.querySelector('.tv-view.active') || document;
        const list = [...root.querySelectorAll('.focusable')];
        if (!overlayEl) {
            const nav = document.getElementById('topbar');   // 顶部导航常驻可达
            if (nav) list.unshift(...nav.querySelectorAll('.focusable'));
        }
        const out = [];
        for (const el of list) {
            if (!canFocus(el)) continue;
            const rect = el.getBoundingClientRect();
            if (rect.width > 0) out.push({ el, rect });
        }
        return out;
    }

    function focusables() { return focusableRects().map(i => i.el); }

    let heroFollowTimer = null;
    function setFocus(el, scroll = true, rect = null) {
        if (!canFocus(el) || el === current && el.classList.contains('focused')) return;
        clearTimeout(heroFollowTimer);
        if (current) current.classList.remove('focused');
        current = el;
        el.classList.add('focused');
        if (scroll) ensureVisible(el, rect);

        // Netflix TV 行为：首页焦点停留 0.4s 后，Billboard 切换为当前聚焦影片
        if (state.view === 'home' && el._doubanItem) {
            clearTimeout(heroFollowTimer);
            heroFollowTimer = setTimeout(() => setHero(el._doubanItem), 400);
        }

        // 发现页：焦点移到网格末尾两行附近时，自动追加下一批
        if (state.view === 'discover' && el.classList.contains('tv-tile')) {
            const box = document.getElementById('discResults');
            if (el.parentElement === box && !state.discover.done) {
                const idx = [...box.children].indexOf(el);
                if (box.children.length - idx <= 14) loadDiscover(true);
            }
        }
    }

    // 纵向滚动自己做动画：浏览器的 scroll-behavior: smooth 时长随距离变长（换排要滚 700px
    // 时能拖到 400ms 以上），按下到画面动起来之间的空白就是这么来的。固定 180ms + 快出缓动，
    // 起步第一帧就有明显位移，节奏也不随距离变。
    let scrollRaf = 0;
    function smoothScrollTo(box, top, duration = 200) {
        cancelAnimationFrame(scrollRaf);
        const from = box.scrollTop;
        const max = box.scrollHeight - box.clientHeight;
        const dist = Math.max(0, Math.min(top, max)) - from;
        if (Math.abs(dist) < 2) return;
        const t0 = performance.now();
        const step = () => {
            const p = Math.min(1, (performance.now() - t0) / duration);
            box.scrollTop = from + dist * (1 - Math.pow(1 - p, 3));   // ease-out cubic
            if (p < 1) scrollRaf = requestAnimationFrame(step);
        };
        scrollRaf = requestAnimationFrame(step);
    }

    // 找到真正在滚的那个祖先容器（各视图自身滚动，发现/搜索页则可能是内层网格）
    function scrollBox(el) {
        let p = el.parentElement;
        while (p && p !== document.body) {
            const oy = getComputedStyle(p).overflowY;
            if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight + 2) return p;
            p = p.parentElement;
        }
        return null;
    }

    // rect 可由调用方传入（几何导航已经读过一遍），省一次强制布局
    function ensureVisible(el, rect = null) {
        // 筛选浮层内的元素固定定位，无需滚动（滚动反而会拖动底下的网格）
        if (el.closest('#discFilters.overlay')) return;
        // 横向：所在 row 手动 translateX 使卡片居中偏左
        const track = el.closest('.tv-row-track');
        const vr = rect || el.getBoundingClientRect();   // 本次唯一必须现读的几何量
        if (track) {
            const m = trackMetrics(track);
            const pad = window.innerWidth * 0.04;
            const cur = parseFloat(track.dataset.tx || '0');
            // 卡片当前视口位置减去排的固定左边界，得到它在排内的偏移
            let tx = cur - ((vr.left - m.left) - pad);
            const minTx = Math.min(0, m.rowW - m.scrollW - pad);
            tx = Math.max(minTx, Math.min(0, tx));
            track.dataset.tx = tx;
            track.style.transform = `translateX(${tx}px)`;
        }
        // 纵向：让元素滚入视区。
        // 例外：聚焦首页第一排时回滚到顶部，保持 Billboard 完整可见（Netflix TV 行为）
        const rowEl = el.closest('.tv-row');
        const rowsEl = document.getElementById('rows');
        if (rowEl && rowsEl && rowEl === rowsEl.firstElementChild) {
            const home = document.getElementById('viewHome');
            if (home && home.scrollTop > 0) smoothScrollTo(home, 0);
            return;
        }
        // 已经舒服地在视区里就别滚：同排左右移动占按键的绝大多数，多余的滚动动画
        // 会和排内 translateX 过渡打架
        const margin = window.innerHeight * 0.12;
        if (vr.top >= margin && vr.bottom <= window.innerHeight - margin) return;
        const box = scrollBox(el);
        if (!box) return;
        // 把元素滚到容器垂直居中
        const br = box.getBoundingClientRect();
        smoothScrollTo(box, box.scrollTop + (vr.top - br.top) - (box.clientHeight - vr.height) / 2);
    }

    // 排的左边界、可视宽、内容总宽在这一排建好之后就不再变，但 scrollWidth / clientWidth /
    // getBoundingClientRect 每次读都会触发一次整排（十几张卡）的强制布局。
    // 缓存在元素上，只在窗口尺寸变化时作废 —— 这是按键路径上最后一处强制回流。
    let metricsEpoch = 0;
    window.addEventListener('resize', () => { metricsEpoch++; });
    function trackMetrics(track) {
        if (track._metrics && track._metricsEpoch === metricsEpoch &&
            track._metricsCount === track.children.length) {
            return track._metrics;
        }
        const row = track.parentElement;
        track._metrics = {
            left: row.getBoundingClientRect().left,
            rowW: row.clientWidth,
            scrollW: track.scrollWidth,
        };
        track._metricsEpoch = metricsEpoch;
        track._metricsCount = track.children.length;
        return track._metrics;
    }

    function center(rect) { return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }; }

    // 横排的结构是已知的：同排左右就是相邻兄弟，跨排只需看目标排。走这条快路可以免掉
    // 「读 70+ 个元素 rect」的全量强制布局 —— 首页的按键绝大多数都命中这里。
    // 排头/排尾、非横排布局（发现页网格、设置页等）返回 false，交回几何导航兜底。
    function fastNavigate(dir) {
        if (overlayEl || !current) return false;
        const track = current.parentElement;
        if (!track || !track.classList.contains('tv-row-track')) return false;

        if (dir === 'left' || dir === 'right') {
            const sib = dir === 'left' ? current.previousElementSibling : current.nextElementSibling;
            if (!sib || !sib.classList.contains('focusable')) return false;
            // rect 在这里读一次并传下去，ensureVisible 就不必再读
            setFocus(sib, true, sib.getBoundingClientRect());
            return true;
        }
        const rows = [...document.querySelectorAll('#rows .tv-row')];
        const i = rows.indexOf(track.parentElement);
        const target = rows[dir === 'up' ? i - 1 : i + 1];
        if (i < 0 || !target) return false;
        const tiles = [...target.querySelectorAll('.focusable')];
        if (!tiles.length) return false;
        // 只读目标排这十几个 rect，按横向位置就近对齐
        const cx = current.getBoundingClientRect().left;
        let best = tiles[0], bestD = Infinity, bestRect = null;
        for (const t of tiles) {
            const r = t.getBoundingClientRect();
            const d = Math.abs(r.left - cx);
            if (d < bestD) { bestD = d; best = t; bestRect = r; }
        }
        setFocus(best, true, bestRect);
        return true;
    }

    function navigate(dir) {
        // 焦点所在节点被重渲染移除时（如药丸区刷新），其 rect 全为 0，会把方向判断带偏
        if (!canFocus(current)) {if(current)current.classList.remove('focused');current=null;}
        if (fastNavigate(dir)) return;
        if (current && current.parentElement && current.parentElement.classList.contains('tv-row-track') && (dir === 'left' || dir === 'right')) return;

        const items = focusableRects();
        if (!current) {
            const root = overlayEl || document.querySelector('.tv-view.active');
            const first=items.find(x=>root&&root.contains(x.el))||items[0];
            if(first)setFocus(first.el);
            return;
        }
        const from = current.getBoundingClientRect();
        const fc = center(from);
        let best = null, bestScore = Infinity, bestRect = null;

        for (const { el, rect: r } of items) {
            if (el === current) continue;
            const c = center(r);
            const dx = c.x - fc.x, dy = c.y - fc.y;
            // 方向过滤
            if (dir === 'left' && dx > -8) continue;
            if (dir === 'right' && dx < 8) continue;
            if (dir === 'up' && dy > -8) continue;
            if (dir === 'down' && dy < 8) continue;
            // 主轴距离 + 交叉轴惩罚
            let primary, cross;
            if (dir === 'left' || dir === 'right') { primary = Math.abs(dx); cross = Math.abs(dy); }
            else { primary = Math.abs(dy); cross = Math.abs(dx); }
            const horizontal = dir === 'left' || dir === 'right';
            const overlap = horizontal ? Math.min(from.bottom,r.bottom)-Math.max(from.top,r.top) : Math.min(from.right,r.right)-Math.max(from.left,r.left);
            if (horizontal && (overlap <= 0 || cross > Math.max(from.height,r.height)*0.65)) continue;
            if (!horizontal && Math.abs(dy) < Math.min(from.height,r.height)*0.5) continue;
            const score = primary + cross * (horizontal ? 4 : 1.3) + (overlap > 0 ? 0 : Math.max(70,from.width*.5));
            if(horizontal && current.closest('#discFilters,#liveFilters,#keyboard,#navMenu')!==el.closest('#discFilters,#liveFilters,#keyboard,#navMenu'))continue;
            if (score < bestScore) { bestScore = score; best = el; bestRect = r; }
        }
        // 从键盘进拼音候选栏：落在第一个字（最常用的那个），而不是正上方碰巧对着的字
        if (best && best.closest('#pyCands') && !current.closest('#pyCands')) {
            const first = best.parentElement.querySelector('.py-cand');
            if (first) { best = first; bestRect = null; }
        }
        if (best) setFocus(best, true, bestRect);
    }

    // ============================================================
    //  2. 视图切换
    // ============================================================
    // 返回栈：每次往前走（点顶部导航、进详情）先把当前页和焦点压进来，返回键逐个弹出，
    // 严格回到上一页、焦点落回离开时那张卡。之前返回是写死的（详情回搜索/主页、其余一律回主页），
    // 从主页或发现页进详情再返回会被甩到搜索页，从设置进历史再返回也直接回了主页。
    const navStack = [];
    const NAV_STACK_MAX = 30;

    // 焦点节点可能随重渲染被换掉（历史页、设置页每次进来都重建），记下所在容器和文字/序号，回来时照着找
    function focusMark() {
        const el = current && current.isConnected ? current : null;
        if (!el) return null;
        const parent = el.parentElement;
        const sibs = parent ? [...parent.querySelectorAll(':scope > .focusable')] : [];
        return { el, parentId: parent && parent.id, text: el.textContent, index: sibs.indexOf(el) };
    }
    function resolveMark(m) {
        if (!m) return null;
        if (m.el.isConnected && m.el.offsetParent !== null) return m.el;
        const box = m.parentId && document.getElementById(m.parentId);
        if (!box) return null;
        const sibs = [...box.querySelectorAll(':scope > .focusable')];
        return sibs.find(e => e.textContent === m.text) || sibs[m.index] || sibs[sibs.length - 1] || null;
    }

    // 往前走到新页面（返回键能回到这里）
    function goView(name) {
        if (name === state.view) return;
        navStack.push({ view: state.view, focus: focusMark() });
        if (navStack.length > NAV_STACK_MAX) navStack.shift();
        showView(name);
    }

    // restoreFocus: 返回时要落回的焦点，不给就用各页默认焦点
    function showView(name, restoreFocus) {
        if (state.view === 'detail' && name !== 'detail') detailToken++;
        clearTimeout(heroFollowTimer);
        state.view = name;
        document.querySelectorAll('.tv-view').forEach(v => v.classList.remove('active'));
        const map = { home: 'viewHome', discover: 'viewDiscover', search: 'viewSearch', detail: 'viewDetail', settings: 'viewSettings', history: 'viewHistory', live: 'viewLive' };
        document.getElementById(map[name]).classList.add('active');
        // 顶部导航高亮
        document.querySelectorAll('#navMenu .focusable').forEach(b =>
            b.classList.toggle('active', b.dataset.nav === (name === 'detail' ? '' : name)));
        // 视图数据刷新
        if (name === 'home') {
            if (state.homeStale) { state.homeStale = false; loadHome(); }
        }
        else if (name === 'discover') {renderDiscover();if(!document.getElementById('discResults').children.length)loadDiscover();}
        else if (name === 'search') { if(!document.getElementById('keyboard').children.length){buildKeyboard();renderQuery();} renderSearchHistoryChips(); }
        else if (name === 'settings') renderSettings();
        else if (name === 'history') renderHistoryView();
        else if (name === 'live') renderLive();
        // 默认焦点
        const entryFocus=current;
        setTimeout(() => {
            if (state.view !== name || overlayEl || (current!==entryFocus && canFocus(current))) return;
            const back = typeof restoreFocus === 'function' ? restoreFocus() : null;
            if (back) setFocus(back);
            else if (name === 'home') setFocus(document.querySelector('#rows .tv-tile') || document.getElementById('heroPlay'));
            else if (name === 'discover') setFocus(document.querySelector('#discForm .chip'));
            else if (name === 'search') setFocus(document.querySelector('#keyboard .key'));
            else if (name === 'settings') setFocus(document.querySelector('#srcActions .chip'));
            else if (name === 'live') setFocus(document.querySelector('#liveFilters .focusable'));
            else if (name === 'history') setFocus(document.querySelector('#historyGrid .tv-tile') || document.getElementById('navHistory'));
            else if (name === 'detail') setFocus(document.querySelector('#sourceTabs .source-tab') || document.querySelector('#episodes .ep'));
        }, 60);
    }

    function goBack() {
        if (state.view === 'detail') { if (!popView()) showView('home'); return; }
        confirmExit();
    }

    // 回到上一页；栈空时（首页）无处可退，返回 false
    function popView() {
        const prev = navStack.pop();
        if (!prev) return false;
        showView(prev.view, () => resolveMark(prev.focus));
        return true;
    }

    // ============================================================
    //  3. 键盘 / 遥控器事件
    // ============================================================
    document.addEventListener('keydown', (e) => {
        // 弹层优先（选项 > 文本输入 > 筛选浮层 > 密码）
        if (optGate.active) { optGate.onKey(e); return; }
        if (promptGate.active) { promptGate.onKey(e); return; }
        if (filterGate.active) { filterGate.onKey(e); return; }
        if (pwGate.active) { pwGate.onKey(e); return; }
        // 加载遮罩盖着时按键归它（返回=取消加载）。onKey 返回 false 表示遮罩已经不在了，
        // 那就当没这道门，按键继续往下走
        if (loadingGate.active && loadingGate.onKey(e)) return;

        switch (e.key) {
            case 'ArrowUp':    e.preventDefault(); navigate('up'); break;
            case 'ArrowDown':  e.preventDefault(); navigate('down'); break;
            case 'ArrowLeft':  e.preventDefault(); navigate('left'); break;
            case 'ArrowRight': e.preventDefault(); navigate('right'); break;
            case 'Enter':      e.preventDefault(); if (!e.repeat && canFocus(current)) current.click(); break;
            case 'Backspace':
            case 'Escape':
            case 'GoBack':
            case 'BrowserBack': e.preventDefault(); goBack(); break;
            default:
                // 搜索页支持物理键盘直接输入（PC / 带键盘的遥控器）
                if (state.view === 'search' && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
                    appendQuery(e.key);
                }
        }
    });

    // Android 壳的返回键不经过浏览器 keydown，而是注入脚本调这里（见 MainActivity.JS_BACK）。
    // 「这一下该退出 App 还是该关掉点什么」必须由页面判断：壳子自己只看 .tv-view.active 的话，
    // 首页上盖着加载遮罩（或密码框、选项弹层）时按返回会把整个 App 退掉。
    window.tvBack = function () {
        const busy = optGate.active || promptGate.active || filterGate.active ||
            pwGate.active || loadingGate.isUp();
        if (busy) {
            // 交给上面那条统一链路：该关弹层的关弹层，该逐级返回的逐级返回
            document.dispatchEvent(new KeyboardEvent('keydown', {
                key: 'Backspace', keyCode: 8, bubbles: true, cancelable: true
            }));
            return;
        }
        goBack();   // 详情逐级返回，主页面退出确认
    };

    // 首页按返回不直接退 App：遥控器上返回键很容易多按一下，先弹确认。
    // 确认框开着时 optGate.active 为真，再按返回走上面的 busy 分支＝取消。
    async function confirmExit() {
        const ok = await optGate.open('退出 光屿？', [
            { text: '取消', value: null },
            { text: '退出', value: true, cls: 'warn' },
        ]);
        if (ok && window.AndroidTV) AndroidTV.exitApp();
    }

    // 鼠标悬停也能获取焦点（兼容 PC 调试）
    let pointerX=null,pointerY=null;
    document.addEventListener('mousemove', (e) => {
        if(e.clientX===pointerX&&e.clientY===pointerY)return;
        pointerX=e.clientX;pointerY=e.clientY;
        if(window.AndroidTV)return;
        const f=e.target.closest('.focusable');if(canFocus(f))setFocus(f,false);
    });

    // ============================================================
    //  4. 首页（豆瓣推荐，Netflix 横排）
    // ============================================================
    const HOME_ROWS = [
        { title: '热门电影', type: 'movie', tag: '热门' },
        { title: '热门剧集', type: 'tv', tag: '热门' },
        { title: '豆瓣高分', type: 'movie', tag: '豆瓣高分' },
        { title: '欧美精选', type: 'movie', tag: '欧美' },
        { title: '综艺', type: 'tv', tag: '综艺' },
    ];

    let homeLoadGeneration=0;
    const HOME_CACHE_KEY='homeRecommendationsV2';
    const yieldHomeFrame=()=>new Promise(resolve=>setTimeout(resolve,32));
    async function loadHome() {
        const generation=++homeLoadGeneration;
        const rowsEl=document.getElementById('rows');
        rowsEl.textContent='';
        if(localStorage.getItem('doubanEnabled')==='false'){
            rowsEl.textContent='豆瓣推荐已在设置中关闭，可使用搜索查找影片。';return;
        }
        let cache={};try{cache=JSON.parse(localStorage.getItem(HOME_CACHE_KEY)||'{}')||{};}catch(e){}
        let heroSet=false;
        const valid=()=>generation===homeLoadGeneration&&localStorage.getItem('doubanEnabled')!=='false';
        const draw=async(cfg,subs)=>{
            if(!valid()||!subs.length)return;
            const row=document.createElement('div');row.className='tv-row';
            row.innerHTML='<h3 class="tv-row-title">'+esc(cfg.title)+'</h3><div class="tv-row-track" data-tx="0"></div>';
            const track=row.querySelector('.tv-row-track');
            rowsEl.appendChild(row);
            if(!heroSet){setHero(subs[0]);heroSet=true;}
            for(let i=0;i<subs.length;i+=4){
                if(!valid())return;
                const frag=document.createDocumentFragment();
                subs.slice(i,i+4).forEach(item=>frag.appendChild(makeCard(item)));
                track.appendChild(frag);await yieldHomeFrame();
            }
        };
        // Fetch at most two uncached rows concurrently, preserving display order.
        const pending=new Map();
        let next=0;
        const prepare=async cfg=>{
            const k=cfg.type+'|'+cfg.tag, hit=cache[k];
            if(hit&&Array.isArray(hit.items)&&hit.items.length&&Date.now()-hit.time<86400000)return hit.items;
            try{
                const url='https://movie.douban.com/j/search_subjects?type='+cfg.type+'&tag='+encodeURIComponent(cfg.tag)+'&sort=recommend&page_limit=14&page_start=0';
                const data=await fetchDoubanData(url);
                const subs=Array.isArray(data?.subjects)?data.subjects.filter(x=>x&&x.title).slice(0,14):[];
                if(valid()&&subs.length){cache[k]={time:Date.now(),items:subs.map(x=>({id:x.id,title:x.title,cover:x.cover,rate:x.rate}))};return subs;}
            }catch(e){}
            return hit&&Array.isArray(hit.items)?hit.items.filter(x=>x&&x.title):[];
        };
        const fill=()=>{while(valid()&&pending.size<2&&next<HOME_ROWS.length){const i=next++;pending.set(i,prepare(HOME_ROWS[i]));}};
        fill();
        for(let i=0;i<HOME_ROWS.length;i++){
            if(!valid())return;
            const items=await pending.get(i);
            pending.delete(i);fill();
            if(!valid())return;
            await draw(HOME_ROWS[i],items||[]);
        }
        if(!valid())return;
        try{localStorage.setItem(HOME_CACHE_KEY,JSON.stringify(cache));}catch(e){}
        if(!rowsEl.children.length)rowsEl.textContent='无法加载豆瓣推荐，仍可使用搜索查找影片。';
    }

    // 豆瓣接口默认给 s_ratio_poster 小图；升级到 l_ratio_poster 大图（非豆瓣 URL 原样返回）
    function hdCover(u) {
        return (u || '')
            .replace('/s_ratio_poster/', '/l_ratio_poster/')
            .replace('/m_ratio_poster/', '/l_ratio_poster/');
    }

    let heroIdentity = '';
    function setHero(item) {
        const identity = String(item.id || item.title) + '|' + String(item.cover || '');
        if (identity === heroIdentity) return;
        heroIdentity = identity;
        const bg = document.getElementById('heroBg');
        // 右侧清晰主图层要大图（小图铺满 Billboard 会糊）
        const cover = hdCover(item.cover);
        const sharp = document.getElementById('heroBgSharp');
        if (sharp) sharp.style.backgroundImage = cover ? `url("${proxyImg(cover)}")` : '';
        // 底层氛围图是 blur(18px) 糊掉的，用原图（豆瓣小图）就够：省掉一张大图的
        // 下载与解码，电视上焦点每停一次都要换这张图，差别很明显
        bg.style.backgroundImage = '';
        document.getElementById('heroTitle').textContent = item.title || '光屿';
        document.getElementById('heroMeta').innerHTML =
            (item.rate ? `<span class="rate">★ ${item.rate}</span>` : '') +
            `<span>豆瓣推荐</span>`;
        document.getElementById('heroDesc').textContent = '按 OK 键搜索并播放该影片';
        const open = () => openDetailByTitle(item.title, item.cover);
        document.getElementById('heroPlay').onclick = open;
        document.getElementById('heroInfo').onclick = () => showMovieInfo(item);
    }

    function makeCard(item, portrait) {
        const tile = document.createElement('div');
        tile.className = 'tv-tile focusable' + (portrait ? ' portrait' : '');
        const safeTitle = esc(item.title || '');
        tile.innerHTML = `
            <div class="thumb">
                <img src="${esc(proxyImg(item.cover))}" referrerpolicy="no-referrer" loading="lazy" decoding="async"
                     onerror="this.onerror=null;this.style.display='none';this.nextElementSibling.style.display='flex';this.parentElement.classList.add('noimg');">
                <div class="fallback" style="display:none">${safeTitle}</div>
                ${item.rate ? `<div class="badge">★ ${esc(String(item.rate))}</div>` : ''}
                <div class="cap"><div class="cap-title">${safeTitle}</div></div>
            </div>`;
        if (!portrait) tile._doubanItem = item;   // 供 Billboard 焦点跟随使用（仅首页）
        tile.onclick = () => openDetailByTitle(item.title, item.cover);
        return tile;
    }

    // ---------- 观看历史页（顶栏时钟图标打开，返回键回主页） ----------
    // viewingHistory 与主项目 player.js 同键同格式。但电视 App 里 player.html 被壳子拦下改走原生
    // ExoPlayer，player.js 根本不会跑，所以历史必须由这里在起播时写入（见 recordHistory），
    // 退出原生播放器时再由壳子回调 tvPlaybackReport 把看到哪一集、哪个位置写回去。
    function renderHistoryView() {
        const grid = document.getElementById('historyGrid');
        grid.innerHTML = '';
        const history = store.get('viewingHistory', []);
        const list = Array.isArray(history) ? history.slice(0, 30) : [];
        if (!list.length) {
            grid.innerHTML = '<div class="history-empty">暂无观看历史</div>';
            return;
        }
        list.forEach(item => {
            const card = makeHistoryCard(item);
            grid.appendChild(card);
            if (!item.vod_pic) backfillHistoryCover(item, card);
        });
    }

    function makeHistoryCard(item) {
        const tile = document.createElement('div');
        tile.className = 'tv-tile focusable';
        const pct = item.duration ? Math.min(100, Math.round((item.playbackPosition || 0) / item.duration * 100)) : 0;
        const epText = (Array.isArray(item.episodes) && item.episodes.length > 1)
            ? `第${(item.episodeIndex || 0) + 1}集` : '';
        const coverHtml = item.vod_pic
            ? `<img class="cw-cover" src="${proxyImg(item.vod_pic)}" loading="lazy"
                   onerror="this.parentElement.classList.remove('has-cover');this.remove();">`
            : '';
        tile.innerHTML = `
            <div class="thumb cw${item.vod_pic ? ' has-cover' : ''}">
                ${coverHtml}
                <div class="cw-body">
                    <div class="cw-title">${esc(item.title)}</div>
                    <div class="cw-meta">${epText}${epText && item.sourceName ? ' · ' : ''}${esc(item.sourceName || '')}</div>
                    <div class="cw-pct">${pct ? '已看 ' + pct + '%' : icon('play') + ' 继续播放'}</div>
                </div>
                <div class="cw-progress" style="width:${pct}%"></div>
            </div>`;
        tile.onclick = () => openHistoryDetail(item);
        return tile;
    }

    // 旧历史记录没存封面：按标题在原采集源精确搜索补一张，写回 viewingHistory 并就地更新卡片
    const coverBackfillTried = new Set();
    async function backfillHistoryCover(item, tile) {
        if (!item.title || !item.sourceCode) return;
        const key = item.sourceCode + '|' + item.title;
        if (coverBackfillTried.has(key)) return;
        coverBackfillTried.add(key);
        try {
            const res = await searchByAPIAndKeyWord(item.sourceCode, item.title);
            const hit = (res || []).find(i =>
                (i.vod_name || '').trim() === item.title.trim() && i.vod_pic);
            if (!hit) return;
            item.vod_pic = hit.vod_pic;
            const history = store.get('viewingHistory', []);
            const target = history.find(h =>
                h.title === item.title && h.showIdentifier === item.showIdentifier && !h.vod_pic);
            if (target) { target.vod_pic = hit.vod_pic; store.set('viewingHistory', history); }
            const thumb = tile.querySelector('.thumb');
            if (thumb && !thumb.querySelector('.cw-cover')) {
                const img = document.createElement('img');
                img.className = 'cw-cover';
                img.loading = 'lazy';
                img.onerror = () => { thumb.classList.remove('has-cover'); img.remove(); };
                img.src = proxyImg(hit.vod_pic);
                thumb.classList.add('has-cover');
                thumb.prepend(img);
            }
        } catch (e) {}
    }

    // 同一部剧在历史里只留一条：标题 + 源 + 剧集标识（源_vod_id，没有 id 就用第一集直链）
    function showIdentifierOf(sourceCode, vodId, episodes) {
        if (sourceCode && vodId) return sourceCode + '_' + vodId;
        return (episodes && episodes[0]) || '';
    }
    function sameShow(a, b) {
        return a && b && a.title === b.title && (a.sourceCode || '') === (b.sourceCode || '') &&
            (a.showIdentifier || '') === (b.showIdentifier || '');
    }

    // 起播时写一条历史（已有则更新并挪到最前）。字段与 player.js 的 addToViewingHistory 一致，
    // 这样网页播放器兜底时写的记录和这里写的能互相识别
    // 正在原生播放器里播的那部：tvPlaybackReport 回来时按它找记录。必须落盘——电视内存小，
    // 原生播放器在前台时 WebView 渲染进程常被系统回收，页面一重建内存里的这份就没了，
    // 回报的集数/进度会被整个丢掉（历史于是永远停在起播那一集）
    const LAST_PLAYED_KEY = 'tvLastPlayed';
    let lastPlayed = store.get(LAST_PLAYED_KEY, null);
    function recordHistory({ title, episodes, episodeIndex, sourceCode, vodId, pic, position, showIdentifier }) {
        const eps = Array.isArray(episodes) ? episodes.slice() : [];
        const idx = episodeIndex || 0;
        const entry = {
            title: title || '',
            directVideoUrl: eps[idx] || '',
            url: '',
            episodeIndex: idx,
            sourceName: sourceCode ? sourceLabel(sourceCode) : '',
            vod_id: vodId || '',
            vod_pic: pic || '',
            sourceCode: sourceCode || '',
            showIdentifier: showIdentifier || showIdentifierOf(sourceCode, vodId, eps),
            timestamp: Date.now(),
            playbackPosition: position || 0,
            duration: 0,
            episodes: eps,
        };
        lastPlayed = { title: entry.title, sourceCode: entry.sourceCode, showIdentifier: entry.showIdentifier };
        store.set(LAST_PLAYED_KEY, lastPlayed);
        let history = store.get('viewingHistory', []);
        if (!Array.isArray(history)) history = [];
        const at = history.findIndex(h => sameShow(h, entry));
        if (at !== -1) {
            const old = history.splice(at, 1)[0];
            // 接着看同一集：保留上次的进度/时长；换了集：进度从头算
            if (old.episodeIndex === idx) {
                entry.playbackPosition = entry.playbackPosition || old.playbackPosition || 0;
                entry.duration = old.duration || 0;
            }
            entry.vod_pic = entry.vod_pic || old.vod_pic || '';
            if (!eps.length && Array.isArray(old.episodes)) entry.episodes = old.episodes;
        }
        history.unshift(entry);
        if (history.length > 50) history.length = 50;
        store.set('viewingHistory', history);
    }

    // 原生播放器退出时由壳子回调（MainActivity.onActivityResult）：看到第几集、第几秒、总长几秒
    window.tvPlaybackReport = function (index, posSec, durSec) {
        if (!lastPlayed) lastPlayed = store.get(LAST_PLAYED_KEY, null);
        if (!lastPlayed) return;
        const history = store.get('viewingHistory', []);
        const it = Array.isArray(history) ? history.find(h => sameShow(h, lastPlayed)) : null;
        if (!it) return;
        if (typeof index === 'number' && index >= 0) {
            it.episodeIndex = index;
            if (Array.isArray(it.episodes) && it.episodes[index]) it.directVideoUrl = it.episodes[index];
        }
        it.playbackPosition = Math.max(0, Math.floor(posSec || 0));
        it.duration = Math.max(0, Math.floor(durSec || 0));
        it.timestamp = Date.now();
        store.set('viewingHistory', history);
        // 正停在历史页（从这儿点进去播的）：卡片上的集数/进度条要跟着刷新
        if (state.view === 'history') {
            renderHistoryView();
            setFocus(document.querySelector('#historyGrid .tv-tile') || document.getElementById('navHistory'));
        }
        // 正停在选集页（从历史点进来的常态）：把「上次看到」的标记挪到刚看完的那一集
        else if (state.view === 'detail' && state.detail) {
            state.detail.resumeIndex = it.episodeIndex;
            const d = state.detail;
            if (Array.isArray(d.episodes) && d.episodes.length && d.results[d.selectedIdx]) {
                renderEpisodes(d.episodes, d.results[d.selectedIdx]);
            }
        }
    };

    // 点历史记录不再直接开播，而是进这部剧的选集页：能换源、能挑集数，
    // 播完按返回也落在选集页（而不是被甩回历史页）。选集页会预选历史里那个源，
    // 并把上次看到的那一集标出来、焦点直接落上去。
    function openHistoryDetail(item) {
        if (!ensureVerified()) return;
        const idx = item.episodeIndex || 0;
        if (item.title) {
            openDetailByTitle(item.title, item.vod_pic, idx, item.sourceCode || '');
            return;
        }
        // 连片名都没有的老记录：没法搜，只能照旧直接播
        const eps = Array.isArray(item.episodes) ? item.episodes : [];
        const url = eps[idx] || item.directVideoUrl;
        if (!url) {
            if (item.url) { window.location.href = item.url; return; }   // 网页播放器写的老记录
            toast('该记录缺少播放地址');
            return;
        }
        try {
            if (eps.length) localStorage.setItem('currentEpisodes', JSON.stringify(eps));
            localStorage.setItem('currentVideoTitle', item.title || '');
            localStorage.setItem('currentEpisodeIndex', String(idx));
        } catch (e) {}
        recordHistory({
            title: item.title, episodes: eps.length ? eps : [url], episodeIndex: idx,
            sourceCode: item.sourceCode, vodId: item.vod_id, pic: item.vod_pic,
            position: item.playbackPosition, showIdentifier: item.showIdentifier,   // 沿用旧记录的标识，别写成第二条
        });
        window.location.href = 'player.html?' + new URLSearchParams({
            url,
            title: item.title || '',
            index: String(idx),
            position: String(Math.floor(item.playbackPosition || 0)),
            source: item.sourceCode || '',
            id: item.vod_id || '',
            pic: item.vod_pic || '',
            returnUrl: 'index.html'
        }).toString();
    }

    // ============================================================
    //  5. 搜索（屏幕虚拟键盘）
    // ============================================================
    const KEYS = [
        ...'ABCDEFGHIJ'.split(''),
        ...'KLMNOPQRST'.split(''),
        ...'UVWXYZ0123'.split(''),
        ...'456789'.split(''),
    ];

    // 搜完一轮之后再敲字，意思一定是「重新搜一个」而不是往旧词后面接着拼。
    // 这个标记让搜完后的第一个字自动把上一轮的词清掉，不用先摸到「清空」键。
    let queryCommitted = false;
    function appendQuery(ch) {
        if (queryCommitted) { state.query = ''; pyBuf = ''; queryCommitted = false; }
        // 拼音模式下字母先进拼音缓冲区，等选字；数字、空格照常直接上屏
        if (pyMode && /^[a-z]$/i.test(ch)) { pyBuf += ch.toLowerCase(); pyPage = 0; renderQuery(); return; }
        state.query += ch;
        renderQuery();
    }
    // 删除/清空是明确的编辑动作：取消标记，之后按常规编辑旧词
    function editQuery(next) {
        queryCommitted = false;
        state.query = next;
        renderQuery();
    }
    // 删除键：拼音缓冲区里还有字母就先删字母，删空了再删已上屏的字
    function deleteOne() {
        if (pyBuf) { queryCommitted = false; pyBuf = pyBuf.slice(0, -1); pyPage = 0; renderQuery(); return; }
        editQuery(state.query.slice(0, -1));
    }

    // ---------- 离线全拼输入：打拼音逐字选成中文 ----------
    // 首字母联想只认热门片名（联想接口一次只给前 10 条热门词），冷门片名靠它打不出来。
    // 拼音模式下字母先攒在 pyBuf 里，候选栏按字表（js/pinyin-dict.js）列出第一个音节的字，
    // 选一个就上屏并吃掉这个音节，接着列下一个音节，片名能一字不差地打出来。
    const PY_DICT = window.PINYIN_DICT || {};
    const PY_PAGE = 10;
    let pyMode = localStorage.getItem('kbPinyin') === 'true';
    let pyBuf = '', pyPage = 0;
    let pyReturnKey = null;   // 选完字、缓冲区空了之后焦点落回的那个键

    // 缓冲区开头能认出的音节 → { len: 吃掉几个字母, chars: 候选字 }
    // 先找最长的完整音节（xian 不拆成 xi+an）；打到一半的（zh、xia→xiang…）
    // 把所有以它开头的音节的字按各自频率交错排在一起
    function pySegment(buf) {
        for (let n = Math.min(6, buf.length); n > 0; n--) {
            const p = buf.slice(0, n);
            if (PY_DICT[p]) return { len: n, chars: [...PY_DICT[p]] };
        }
        for (let n = Math.min(6, buf.length); n > 0; n--) {
            const p = buf.slice(0, n);
            const lists = Object.keys(PY_DICT).filter(k => k.startsWith(p)).map(k => [...PY_DICT[k]]);
            if (!lists.length) continue;
            const out = [], seen = new Set();
            for (let i = 0; lists.some(l => i < l.length); i++) {
                lists.forEach(l => { if (l[i] && !seen.has(l[i])) { seen.add(l[i]); out.push(l[i]); } });
            }
            return { len: n, chars: out };
        }
        return { len: buf.length, chars: [] };   // 不是拼音（如 v 开头），没有候选
    }

    function pyFallbackFocus() {
        return pyReturnKey && pyReturnKey.isConnected ? pyReturnKey : document.querySelector('#keyboard .key');
    }

    function renderPinyinCands(keepFocus) {
        const box = document.getElementById('pyCands');
        if (!box) return;
        const hadFocus = keepFocus || (current && box.contains(current));
        box.innerHTML = '';
        if (!pyMode || !pyBuf) {
            // 拼音模式下候选栏常驻（放一句提示占位），免得打第一个字母时键盘整体往下跳
            if (pyMode) box.innerHTML = '<span class="chips-label">拼音选字：用下方键盘打全拼，如 manjianghong</span>';
            if (hadFocus) setFocus(pyFallbackFocus());
            return;
        }
        const seg = pySegment(pyBuf);
        const pages = Math.max(1, Math.ceil(seg.chars.length / PY_PAGE));
        pyPage = Math.min(pyPage, pages - 1);
        const label = document.createElement('span');
        label.className = 'chips-label';
        label.textContent = pyBuf.slice(0, seg.len) + (pyBuf.length > seg.len ? ' ' + pyBuf.slice(seg.len) : '') +
            (seg.chars.length ? '：' : '：没有对应的字');
        box.appendChild(label);
        if (pyPage > 0) box.appendChild(chipBtn('‹', () => { pyPage--; renderPinyinCands(true); }, 'py-page'));
        seg.chars.slice(pyPage * PY_PAGE, (pyPage + 1) * PY_PAGE).forEach(ch =>
            box.appendChild(chipBtn(ch, () => pickPinyin(ch, seg.len), 'py-cand')));
        if (pyPage < pages - 1) box.appendChild(chipBtn('›', () => { pyPage++; renderPinyinCands(true); }, 'py-page'));
        // 焦点原本在候选栏（选字/翻页）：留在候选栏第一个字上，接着选下一个
        if (hadFocus) setFocus(box.querySelector('.py-cand') || box.querySelector('.py-page') || pyFallbackFocus());
    }

    function pickPinyin(ch, len) {
        queryCommitted = false;
        state.query += ch;
        pyBuf = pyBuf.slice(len);
        pyPage = 0;
        renderQuery();
    }

    function togglePinyin() {
        pyMode = !pyMode;
        try { localStorage.setItem('kbPinyin', String(pyMode)); } catch (e) {}
        // 切回字母模式：没选完的拼音原样上屏，走首字母/全拼联想
        if (!pyMode && pyBuf) { state.query += pyBuf; pyBuf = ''; }
        buildKeyboard();
        renderQuery();
        setFocus(document.getElementById('kbMode'));
        toast(pyMode ? '拼音输入：打全拼，从上方候选里选字' : '字母输入：首字母或全拼联想片名');
    }

    function buildKeyboard() {
        const kb = document.getElementById('keyboard');
        kb.innerHTML = '';
        KEYS.forEach(k => {
            const el = document.createElement('div');
            el.className = 'key focusable';
            el.textContent = pyMode && /[A-Z]/.test(k) ? k.toLowerCase() : k;
            el.onclick = () => { pyReturnKey = el; appendQuery(k); };
            kb.appendChild(el);
        });
        const space = keyBtn('空格', 'key focusable wide', () => appendQuery(' '));
        const del = keyBtn('删除', 'key focusable wide act', deleteOne, 'backspace');
        const clr = keyBtn('清空', 'key focusable kb-clear', () => { pyBuf = ''; editQuery(''); });
        const go = keyBtn('搜索', 'key focusable wide act kb-search', () => runSearch(), 'search');
        // 拼音选字 / 字母联想 切换，按键上显示的是当前模式
        const mode = keyBtn(pyMode ? '拼音' : '字母', 'key focusable wide act kb-mode', togglePinyin);
        mode.id = 'kbMode';
        kb.append(space, del, clr, go, mode);
    }
    function keyBtn(text, cls, fn, ic) {
        const el = document.createElement('div');
        el.className = cls;
        if (ic) el.innerHTML = icon(ic) + (text ? ' ' + esc(text) : '');
        else el.textContent = text;
        el.onclick = fn;
        return el;
    }
    function renderQuery() {
        const buf = pyBuf ? '<span class="py-buf">' + esc(pyBuf) + '</span>' : '';
        document.getElementById('searchBox').innerHTML =
            (state.query || pyBuf ? esc(state.query) + buf : '<span style="color:var(--text-dim)">输入片名…</span>')
            + '<span class="cursor">|</span>';
        renderPinyinCands();
        scheduleSuggest();
    }
    // 联想/搜索用的输入：还没选字时拿拼音本身去联想（爱奇艺、百度都认全拼），
    // 已经打出中文就只用中文，别把「满江hong」这种半截词送出去
    function typedQuery() {
        const q = state.query.trim();
        return pyBuf && !hasCJK(q) ? (q + pyBuf).trim() : q;
    }

    // ---------- 拼音联想：字母输入 → 中文片名候选 ----------
    // 软键盘只有字母数字，用户实际输入的是全拼（qingyunian）或首字母（qyn）。
    // 采集源是 MacCMS，wd= 只按 vod_name（中文名）做 LIKE 匹配，vod_en(拼音)/vod_sub(别名)
    // 都不参与匹配 —— 实测 wd=qingyunian / QYN / joyoflife 一律 total=0。
    // 所以字母输入必须先联想成中文片名，再拿中文去搜；三路联想互补：
    //   爱奇艺 suggest —— 影视垂直，支持全拼 + 首字母（qyn → 庆余年），结果最干净
    //   百度 suggestion —— 拼音/首字母覆盖最好，但混着网页搜索词（"庆余年演员表"），要清洗
    //   豆瓣 subject_suggest —— 只认中文名/英文原名（拼音一律返回 []），但英文片名靠它
    // 候选词既渲染成「猜你想搜」药丸，也在按「搜索」时自动参与搜索（见 buildSearchQueries）。

    const VIDEO_TAGS = ['电视剧', '电影', '动漫', '动画', '综艺', '纪录片', '少儿', '短剧', '漫剧', '微剧', '系列'];
    const PERSON_TAGS = ['人物', '明星', '演员', '导演'];
    // 联想词尾部噪音：'庆余年演员表'→庆余年、'甄嬛传76集全'→甄嬛传、'三体电视剧'→三体
    const NOISE_TAIL = /(在线观看|免费观看|免费在线|完整版|未删减|高清版|高清|全集|全剧|电视剧|电影版|电影|动漫|动画片|演员表|演员|分集剧情|剧情介绍|剧情|大结局|结局|解说|下载|百度百科|百科|小说原著|小说|原著|漫画|歌曲|图片|壁纸|资源|网盘|迅雷|免费|观看|上映时间|上映|什么时候|好看吗|评价|豆瓣|一共多少集|多少集|多少季|第[0-9一二三四五六七八九十]+集|[0-9]+集全|全[0-9]+集|爱奇艺|腾讯视频|优酷|芒果TV|哔哩哔哩|樱花动漫)$/;
    const SEASON_TAIL = /\s*第[0-9一二三四五六七八九十百]+[季部]$/;
    // 整条就是网页搜索词的（「breakingbad翻译成中文」「甄嬛传哪一年播出的」），直接不作为候选
    const NOISE_ANY = /(什么意思|怎么读|怎么写|翻译成|音标|原曲|简谱|歌词|哪一年|哪个平台|在哪看|在哪播|多少集|多少季|好看吗|值得看|排行|排名|百度|知乎|贴吧|网盘|迅雷|资源|演员表|分集|剧情介绍|大结局|解说|花絮|片尾曲|主题曲|上映时间|取景地|拍摄地|原著小说)/;

    const hasCJK = s => /[一-龥]/.test(s || '');

    function cleanSuggestTitle(s) {
        let t = String(s == null ? '' : s).replace(/[《》【】"'“”‘’]/g, '').trim();
        for (let i = 0; i < 4; i++) {
            const n = t.replace(NOISE_TAIL, '').trim();
            if (!n || n === t) break;
            t = n;
        }
        return t;
    }

    // 走后端代理取文本（联想接口都不带 CORS 头，且 App 内需带鉴权参数）
    async function fetchProxyText(url, timeout = 6000, strict = false) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeout);
        try {
            const res = await fetchSourceResponse(url, undefined, controller.signal);
            if (!res.ok) throw Error('HTTP '+res.status);
            return await res.text();
        } catch (e) {
            if(strict)throw e;
            return '';
        } finally { clearTimeout(timer); }
    }

    // 各引擎统一返回 [{ title, weight }]，weight 越小越可信（0=确定是影视条目）
    async function suggestFromIqiyi(q) {
        const txt = await fetchProxyText(
            'https://suggest.video.iqiyi.com/?if=mobile&key=' + encodeURIComponent(q));
        let data;
        try { data = JSON.parse(txt); } catch (e) { return []; }
        const out = [];
        ((data && data.data) || []).forEach(it => {
            const pe = it.presentation_element || {};
            const tags = (pe.tags || []).map(t => t.name || '');
            if (tags.some(t => PERSON_TAGS.includes(t))) return;          // 影人条目搜不出片子
            const isVideo = tags.some(t => VIDEO_TAGS.includes(t)) || VIDEO_TAGS.includes(it.cname || '');
            const name = it.name || '';
            out.push({ title: cleanSuggestTitle(name), weight: isVideo ? 0 : 2 });
            // 英文原名条目的 show_reason 就是中文译名（Interstellar→星际穿越、Friends→老友记第一季），
            // 采集源只认中文名，这条才是能搜出结果的关键词
            const zh = pe.show_reason || '';
            if (!hasCJK(name) && hasCJK(zh) && zh.length <= 20 && !/[\/、《]/.test(zh)) {
                out.push({ title: cleanSuggestTitle(zh), weight: isVideo ? 0 : 2 });
            }
        });
        return out;
    }

    async function suggestFromBaidu(q) {
        // json=1 返回 JSONP：window.baidu.sug({"q":..,"g":[{"q":"庆余年"},..]})
        const txt = await fetchProxyText(
            'https://suggestion.baidu.com/su?ie=utf-8&json=1&p=3&wd=' + encodeURIComponent(q));
        const m = txt.match(/\{[\s\S]*\}/);
        if (!m) return [];
        let data;
        try { data = JSON.parse(m[0]); } catch (e) { return []; }
        const raw = Array.isArray(data.g) ? data.g.map(i => (i && i.q) || i)
                  : Array.isArray(data.s) ? data.s : [];
        return raw.map(s => ({ title: cleanSuggestTitle(s), weight: 1 }));
    }

    // 不走 fetchDoubanData：它超时 10s 且失败后还会去试早已失效的 allorigins 兜底，
    // 联想是三路并发等齐的，豆瓣一慢就把整次搜索拖住（实测能多等 10s 以上）
    async function suggestFromDouban(q) {
        const txt = await fetchProxyText(
            'https://movie.douban.com/j/subject_suggest?q=' + encodeURIComponent(q), 4000);
        let data;
        try { data = JSON.parse(txt); } catch (e) { return []; }
        return (Array.isArray(data) ? data : [])
            .filter(it => !(it.url || '').includes('/celebrity/'))        // 跳过影人条目
            .map(it => ({ title: cleanSuggestTitle(it.title), weight: 0 }));
    }

    // 输入 → 中文片名候选（按可信度排序）。同一输入只请求一次，逐字输入时前缀命中缓存
    const suggestCache = new Map();
    function resolveTitles(input) {
        const q = (input || '').trim();
        if (!q) return Promise.resolve([]);
        const key = q.toLowerCase();
        if (suggestCache.has(key)) return suggestCache.get(key);

        const ascii = !hasCJK(q);
        // 引擎顺序即同权重下的排序优先级。豆瓣放第一：它认英文原名且直接给中文译名
        // （friends → 老友记 第一季），正是采集源要的关键词
        const engines = ascii
            ? [suggestFromDouban(key), suggestFromIqiyi(key), suggestFromBaidu(key)]
            : [suggestFromDouban(q), suggestFromIqiyi(q)];

        const job = Promise.all(engines.map(p => Promise.resolve(p).catch(() => [])))
            .then(lists => {
                const scored = new Map();
                lists.forEach((list, engineIdx) => {
                    list.forEach((item, i) => {
                        const t = item.title;
                        if (!t || t.length < 2 || t.length > 24) return;
                        if (NOISE_ANY.test(t)) return;
                        // 字母输入时纯字母候选没意义（源按中文名匹配，原样输入另外会搜一次）
                        if (ascii && !hasCJK(t)) return;
                        const score = item.weight * 100 + engineIdx * 10 + i;
                        if (!scored.has(t) || scored.get(t) > score) scored.set(t, score);
                    });
                });
                const ordered = [...scored.entries()].sort((a, b) => a[1] - b[1]).map(e => e[0]);
                return dropWebSearchNoise(withCommonPrefix(ordered)).slice(0, 12);
            });
        suggestCache.set(key, job);
        job.catch(() => suggestCache.delete(key));
        return job;
    }

    // 百度联想常给「追风者软件」「追风者瑞金取景地」这类网页搜索词，片名本身反而不在列表里。
    // 若前几名共享同一中文前缀，就把该前缀本身补成首选候选（→「追风者」）。
    function withCommonPrefix(titles) {
        const top = titles.slice(0, 6).filter(hasCJK);
        if (top.length < 3) return titles;
        // 取「命中最多」的前缀（同命中数取更长的）：命中越多越像片名本体，
        // 只取最长会退化成「追风者若来」这种半截搜索词
        let best = '', bestCount = 0;
        for (const t of top) {
            for (let len = 2; len < t.length; len++) {
                const p = t.slice(0, len);
                if (!hasCJK(p)) continue;
                const count = top.filter(x => x.startsWith(p)).length;
                if (count < 3) continue;
                if (count > bestCount || (count === bestCount && p.length > best.length)) {
                    best = p; bestCount = count;
                }
            }
        }
        best = best.replace(/[第之的与和上下新·\s]+$/, '');   // 「庆余年第」这类断在半个词上的前缀
        if (best.length < 2 || titles.includes(best)) return titles;
        return [best, ...titles];
    }

    // 已有候选 + 非「季/部」后缀 = 网页搜索词（「甄嬛传导演」「庆余年小说原著」），去掉
    const SEASONISH = /^(第[0-9一二三四五六七八九十百]+[季部]|[0-9]{1,2}|之.{1,10}|续集|外传|前传|后传|年番|动态漫画.*|粤语|国语|特别篇|剧场版|终章|完结篇)$/i;
    function dropWebSearchNoise(titles) {
        const kept = [];
        titles.forEach(t => {
            const parent = kept.find(k => t !== k && t.startsWith(k));
            if (parent) {
                const rest = t.slice(parent.length).replace(/^[\s·:：\-—_]+/, '');
                if (!SEASONISH.test(rest)) return;
            }
            kept.push(t);
        });
        return kept;
    }

    let suggestTimer = null, suggestToken = 0;
    function scheduleSuggest() {
        clearTimeout(suggestTimer);
        const box = document.getElementById('searchSuggest');
        if (!box) return;
        const q = typedQuery();
        // 单字/单字母联想没意义，且遥控器逐字输入时每个字都要打三个接口，先攒够 2 位再问
        if (q.length < 2) { box.innerHTML = ''; suggestToken++; return; }
        suggestTimer = setTimeout(async () => {
            const token = ++suggestToken;
            try {
                const titles = await resolveTitles(q);
                if (token !== suggestToken || typedQuery() !== q) return;   // 输入已变化，丢弃过期联想
                renderSuggestChips(titles);
            } catch (e) { /* 联想失败静默，不影响直接搜索 */ }
        }, 450);
    }

    function renderSuggestChips(titles) {
        const box = document.getElementById('searchSuggest');
        if (!box) return;
        box.innerHTML = '';
        if (!titles || !titles.length) return;
        const label = document.createElement('span');
        label.className = 'chips-label';
        label.textContent = '猜你想搜：';
        box.appendChild(label);
        titles.slice(0, 8).forEach(t => box.appendChild(chipBtn(t, () => {
            state.query = t;
            pyBuf = '';
            renderQuery();
            runSearch();
        })));
    }

    // 字母输入 → 实际搜索关键词。primary 一定要搜，fallback 只在 primary 没结果时再搜，
    // 免得次级联想（qyn 也会联想出「企业年金」）把无关片子混进结果
    async function buildSearchQueries(raw) {
        if (hasCJK(raw)) return { primary: [raw], fallback: [] };
        let titles = [];
        try { titles = await resolveTitles(raw); } catch (e) {}
        const bases = [], fulls = [];
        titles.filter(hasCJK).forEach(t => {
            // 去掉「第N季」搜主片名：源里一次能带出全部季，比逐季搜更全
            const b = t.replace(SEASON_TAIL, '').trim() || t;
            if (b.length >= 2 && hasCJK(b) && !bases.includes(b)) bases.push(b);
            if (t !== b && !fulls.includes(t)) fulls.push(t);
        });
        const ranked = [...bases, ...fulls];
        if (!ranked.length) return { primary: [raw], fallback: [] };
        // 原样输入放 fallback：源里偶尔有「星际穿越 Interstellar」这种片名，但拿 FRIENDS 去搜
        // 会把上百个含 friend 的无关条目也捞回来，只在中文候选搜空时才用
        return { primary: ranked.slice(0, 1), fallback: [...ranked.slice(1, 3), raw] };
    }

    async function runSearch() {
        // 拼音没选完就按搜索：已有中文就按中文搜，否则把拼音当字母输入去联想
        if (pyBuf) { state.query = typedQuery(); pyBuf = ''; renderQuery(); }
        const raw = state.query.trim();
        if (!raw) { toast('请输入片名'); return; }
        if (!ensureVerified()) return;
        if (!getSources().length) { toast('没有可用采集源，请到「设置」中选择'); return; }
        // gen：搜索期间用户按返回取消的话，后到的结果一律丢弃，不再把结果页顶出来
        const gen = beginLoading(hasCJK(raw) ? '搜索中…' : '正在联想片名…');
        try {
            const { primary, fallback } = await buildSearchQueries(raw);
            if (loadingCancelled(gen)) return;
            if (!hasCJK(raw)) {
                const titles = await resolveTitles(raw);
                if (loadingCancelled(gen)) return;
                renderSuggestChips(titles);   // 猜错时可直接点别的候选
            }

            let used = primary;
            let list = await searchQueries(primary, gen);
            if (loadingCancelled(gen)) return;
            if (!list.length && fallback.length) {     // 首选候选搜空了，再试次级候选
                used = fallback;
                list = await searchQueries(fallback, gen);
                if (loadingCancelled(gen)) return;
            }
            // 只记真搜到东西的关键词，且记中文片名而不是 QYN 这种字母串，
            // 否则历史里全是联想歪了的词，点一次还是空
            if (list.length) saveSearchHistory(used.filter(hasCJK)[0] || raw);
            renderSearchResults(list, used.filter(hasCJK));
        } catch (e) {
            toast('搜索失败：' + e.message);
        } finally {
            hideLoading();
            // 这一轮搜完了：下次敲字自动从头开始，不再往这个词后面接
            queryCommitted = true;
        }
    }

    async function searchQueries(queries, gen) {
        const cn = queries.filter(hasCJK);
        // 已被取消就别把遮罩重新亮起来
        if (gen === undefined || !loadingCancelled(gen)) {
            showLoading(cn.length ? '搜索「' + cn.join('、') + '」…' : '搜索中…');
        }
        const lists = await Promise.all(queries.map(q => searchAll(q).catch(() => [])));
        return mergeResults(lists, cn[0] || queries[0]);
    }

    // 多关键词结果合并去重（同源同 vod_id 视为同一条），按与关键词的贴合度排序：
    // 源的 wd= 是模糊匹配，会带回一堆沾边条目，纯按片名字典序排会把正主埋在中间
    function mergeResults(lists, keyword) {
        const seen = new Set(), all = [];
        lists.flat().forEach(item => {
            const k = (item.source_code || '') + '|' + (item.vod_id || item.vod_name || '');
            if (seen.has(k)) return;
            seen.add(k);
            all.push(item);
        });
        const kw = (keyword || '').toLowerCase();
        const rank = item => {
            const n = (item.vod_name || '').toLowerCase();
            if (!kw) return 3;
            if (n === kw) return 0;
            if (n.startsWith(kw)) return 1;
            if (n.includes(kw)) return 2;
            return 3;
        };
        all.sort((a, b) =>
            rank(a) - rank(b) ||
            (a.vod_name || '').localeCompare(b.vod_name || '') ||
            (a.source_name || '').localeCompare(b.source_name || ''));
        return all;
    }

    // 黄色内容过滤关键词（与上游 app.js 一致）
    const YELLOW_BANNED = ['伦理片', '福利', '里番动漫', '门事件', '萝莉少女', '制服诱惑', '国产传媒', 'cosplay', '黑丝诱惑', '无码', '日本无码', '有码', '日本有码', 'SWAG', '网红主播', '色情片', '同性片', '福利视频', '福利片'];

    async function boundedMap(items, limit, fn) {
        let next=0;const result=new Array(items.length);
        await Promise.all(Array.from({length:Math.min(limit,items.length)},async()=>{while(next<items.length){const i=next++;result[i]=await fn(items[i],i);}}));return result;
    }
    function applyYellowFilter(list) {
        list = (list || []).filter(item => item && item.vod_id != null && item.vod_name && !/范明明直播|最新网址|永久发布页|加群领取|扫码观看|广告专用|访问域名|备用网址/i.test(String(item.vod_name)));
        if (localStorage.getItem('yellowFilterEnabled') !== 'true') return list;
        return list.filter(item => {
            const typeName = item.type_name || '';
            return !YELLOW_BANNED.some(kw => typeName.includes(kw));
        });
    }

    // 复用主项目 searchByAPIAndKeyWord（js/search.js：支持自定义源与多页抓取），多源合并
    async function searchAll(query) {
        const sources = getSources();
        if (!sources.length) throw new Error('没有可用采集源，请到「设置」中选择');
        let failures=0;
        const results = await boundedMap(sources, 4, src=>searchByAPIAndKeyWord(src,query,true).catch(()=>{failures++;return [];}));
        if(failures===sources.length)throw new Error('所有片源连接失败，请在设置中检测源');
        let all = applyYellowFilter(results.flat());
        // 与上游一致：按片名、来源排序，方便同名结果聚在一起
        all.sort((a, b) =>
            (a.vod_name || '').localeCompare(b.vod_name || '') ||
            (a.source_name || '').localeCompare(b.source_name || ''));
        return all;
    }

    // ---------- 搜索历史（videoSearchHistory，与主项目 ui.js 同键同格式） ----------
    function getSearchHistory() {
        const parsed = store.get(SEARCH_HISTORY_KEY, []);
        if (!Array.isArray(parsed)) return [];
        return parsed
            .map(i => typeof i === 'string' ? { text: i, timestamp: 0 } : i)
            .filter(i => i && i.text);
    }

    function saveSearchHistory(query) {
        query = query.trim().substring(0, 50).replace(/</g, '&lt;').replace(/>/g, '&gt;');
        if (!query) return;
        const now = Date.now();
        let history = getSearchHistory()
            .filter(i => i.timestamp && now - i.timestamp < 5184000000)  // 2 个月有效期
            .filter(i => i.text !== query);
        history.unshift({ text: query, timestamp: now });
        store.set(SEARCH_HISTORY_KEY, history.slice(0, MAX_HISTORY_ITEMS));
        renderSearchHistoryChips();
    }

    function renderSearchHistoryChips() {
        const box = document.getElementById('recentSearches');
        if (!box) return;
        box.innerHTML = '';
        const history = getSearchHistory();
        if (!history.length) return;
        const label = document.createElement('span');
        label.className = 'chips-label';
        label.textContent = '最近搜索：';
        box.appendChild(label);
        history.forEach(h => box.appendChild(chipBtn(h.text, () => {
            state.query = h.text;
            pyBuf = '';
            renderQuery();
            runSearch();
        })));
        box.appendChild(chipBtn('清除记录', () => {
            localStorage.removeItem(SEARCH_HISTORY_KEY);
            renderSearchHistoryChips();
            setFocus(document.querySelector('#keyboard .key'));
        }, 'warn', 'del'));
    }

    function chipBtn(text, fn, cls, ic) {
        const el = document.createElement('div');
        el.className = 'chip focusable' + (cls ? ' ' + cls : '');
        if (ic) el.innerHTML = icon(ic) + (text ? ' ' + esc(text) : '');
        else el.textContent = text;
        el.onclick = fn;
        return el;
    }

    function renderSearchResults(list, guessed) {
        const box = document.getElementById('searchResults');
        document.getElementById('keyboard').classList.toggle('has-results',list.length>0);
        box.innerHTML = '';
        if (!list.length) {
            const tip = hasCJK(state.query)
                ? '换个片名或到「设置」里多选几个采集源试试'
                : ((guessed && guessed.length)
                    ? '已试过联想片名：' + esc(guessed.join('、')) + '；可点上方「猜你想搜」选正确的片名'
                    : '采集源只能按中文片名搜索；请点上方「猜你想搜」里的候选词');
            box.innerHTML = `<div style="grid-column:1/-1;color:var(--text-dim);padding:2vw;line-height:1.8">`
                + `未找到「${esc(state.query)}」相关结果<br><span style="font-size:.85em">${tip}</span></div>`;
            return;
        }
        // 字母输入时告知实际用的中文关键词，避免用户以为搜的是自己打的字母
        if (guessed && guessed.length) {
            const note = document.createElement('div');
            note.style.cssText = 'grid-column:1/-1;color:var(--text-dim);font-size:.85em;padding:0 0 1vw';
            note.textContent = '按「' + guessed.join('、') + '」搜索到以下结果';
            box.appendChild(note);
        }
        // 按片名聚合：一部影片一张卡（与首页豆瓣卡片一致），点进详情后再切换播放源，
        // 避免同一部片在 N 个源里出现 N 张重复卡
        const groups = new Map();
        list.forEach(item => {
            const key = (item.vod_name || '').trim();
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key).push(item);
        });
        groups.forEach(items => {
            const rep = items.find(i => i.vod_pic) || items[0];
            const tile = document.createElement('div');
            tile.className = 'tv-tile portrait focusable';
            const title = esc(rep.vod_name || '');
            const badge = items.length > 1 ? items.length + ' 个源' : (rep.source_name || '');
            tile.innerHTML = `
                <div class="thumb">
                    <img src="${proxyImg(rep.vod_pic)}" loading="lazy"
                         onerror="this.onerror=null;this.style.display='none';this.nextElementSibling.style.display='flex';this.parentElement.classList.add('noimg');">
                    <div class="fallback" style="display:none">${title}</div>
                    <div class="badge" style="color:#9cc2ff">${badge}</div>
                    <div class="cap"><div class="cap-title">${title}</div></div>
                </div>`;
            tile.onclick = () => openDetail(items, 0);
            box.appendChild(tile);
        });
        setTimeout(() => setFocus(box.querySelector('.tv-tile')), 50);
    }

    // ============================================================
    //  6. 详情 + 选集（复用 /api/detail）
    // ============================================================
    function sourceLabel(code) {
        if ((code || '').startsWith('custom_')) {
            const c = getCustomApiInfo(code.replace('custom_', ''));
            const name=String(c&&c.name||'自定义源');
            return /范明明直播|最新网址|扫码观看|广告专用|永久发布页/.test(name)?'自定义源 '+(Number(code.slice(7))+1):name;
        }
        return (window.API_SITES && window.API_SITES[code] && window.API_SITES[code].name) || code;
    }

    // 通过标题搜索后进入详情（用于豆瓣卡片）；cover 为豆瓣封面，详情页优先复用其高清版
    // 立即进入详情页：每个源先显示灰色加载中药丸，各自搜索完成后变为可选，无结果则移除
    let detailToken = 0;
    // resumeIndex: 上次看到第几集（历史入口传入，用于标记并把焦点落上去）
    // preferSource: 优先选中的源（历史入口传入，即上次看的那个源）
    async function openDetailByTitle(title, cover, resumeIndex, preferSource) {
        state.query = title || '';
        pyBuf = '';   // 没选完的拼音别跟着片名一起留在搜索框里
        if (!ensureVerified()) return;
        const sources = getSources();
        if (!sources.length) { toast('没有可用采集源，请到「设置」中选择'); return; }
        goView('detail');

        const token = ++detailToken;
        state.detail = {
            results: [], selectedIdx: -1,
            doubanCover: hdCover(cover) || '',
            pendingSources: sources.map(sourceLabel),
            failedSources: [],
            fuzzy: [],  // 非精确同名结果，全部源无精确匹配时兜底
            resumeIndex: typeof resumeIndex === 'number' ? resumeIndex : -1,
            preferSource: (preferSource && sources.includes(preferSource)) ? preferSource : '',
            waitFor: (preferSource && sources.includes(preferSource)) ? preferSource : '',
        };
        // 先用豆瓣信息占位，剧集区等首个源返回后填充
        document.getElementById('detailPoster').src = proxyImg(hdCover(cover) || '');
        document.getElementById('detailTitle').textContent = title || '';
        document.getElementById('detailMeta').innerHTML = '';
        document.getElementById('detailDesc').textContent = '正在查找片源…';
        document.getElementById('episodes').innerHTML = '';
        updateEpOrderBtn();
        renderSourceTabs();

        boundedMap(sources, 4, src => {
            if(token!==detailToken)return Promise.resolve();
            return searchByAPIAndKeyWord(src, title, true).catch(error => {
                if(token===detailToken) state.detail.failedSources.push({source:sourceLabel(src),reason:error.name==="AbortError"?"超时":error.message});
                return [];
            }).then(list => {
                if (token !== detailToken) return;   // 已打开其他详情或离开
                const d = state.detail;
                if (d.waitFor === src) d.waitFor = '';   // 想等的那个源已经有结论了（有结果或没结果）
                const li = d.pendingSources.indexOf(sourceLabel(src));
                if (li >= 0) d.pendingSources.splice(li, 1);
                const usable = applyYellowFilter(list || []);
                const exact = usable.filter(i => (i.vod_name || '').trim() === (title || '').trim());
                if (exact.length) addDetailResults(exact);
                else d.fuzzy.push(...usable);
                // 全部源返回后仍无精确结果 → 回退到模糊结果（与原 searchAll 行为一致）
                if (!d.pendingSources.length && !d.results.length) {
                    if (d.fuzzy.length) addDetailResults(d.fuzzy);
                    else {
                        const failed=d.failedSources.length;
                        const message=failed===sources.length?'所有片源连接失败，请检测源或检查网页跨域限制':failed?`未找到影片，另有 ${failed} 个源连接失败`:'片源已连接，但未收录该影片';
                        document.getElementById('detailDesc').textContent=message;
                        toast(message);
                    }
                }
                // 想等的源没等来（超时/无结果），别干等着：用先到的源顶上
                if (d.selectedIdx === -1 && d.results.length && !d.waitFor) {
                    d.selectedIdx = 0;
                    loadEpisodes(0);
                }
                renderSourceTabs();
            });
        });
    }

    // 追加结果药丸；首批到达时自动选中并加载剧集。
    // 从历史进来时指定了源：先到的别的源先不认（免得刚进页面加载了别的源的剧集，
    // 等想要的源返回又跳一次），等它返回或确定没结果再决定
    function addDetailResults(items) {
        const d = state.detail;
        const seen=new Set(d.results.map(x=>x.source_code+'|'+x.vod_id));
        for(const x of items){const key=x.source_code+'|'+x.vod_id;if(!seen.has(key)){seen.add(key);d.results.push(x);}}
        if (d.selectedIdx === -1) {
            const at = d.preferSource
                ? d.results.findIndex(i => (i.source_code || '') === d.preferSource)
                : 0;
            if (at >= 0) { d.selectedIdx = at; loadEpisodes(at); }
            else if (!d.waitFor) { d.selectedIdx = 0; loadEpisodes(0); }
        }
    }

    // results: 同一影片的多个源结果，作为「播放源」切换（搜索结果页入口）
    async function openDetail(results, idx, doubanCover) {
        detailToken++;   // 使仍在进行的按标题搜索失效
        state.detail = { results, selectedIdx: idx, doubanCover: doubanCover || '', pendingSources: [], fuzzy: [],
                         resumeIndex: -1, preferSource: '', waitFor: '' };
        goView('detail');
        renderSourceTabs();
        await loadEpisodes(idx);
    }

    function renderSourceTabs() {
        const tabs = document.getElementById('sourceTabs');
        const { results, selectedIdx, pendingSources } = state.detail;
        const focusedIndex = current && current.parentElement === tabs ? current.dataset.sourceIndex : null;
        tabs.innerHTML = '';
        results.forEach((r, i) => {
            const t = document.createElement('div');
            const on = i === selectedIdx;
            t.className = 'source-tab focusable' + (on ? ' selected' : '');
            t.dataset.sourceIndex = String(i);
            const label = sourceLabel(r.source_code) || '源' + (i + 1);
            // 选中的那个带播放图标：提示「再按一次 OK 就开播」
            if (on) t.innerHTML = icon('play') + ' ' + esc(label);
            else t.textContent = label;
            t.onclick = () => {
                // 已选中的源再按一次 OK 就直接开播；原来会重新拉一遍同一个源的剧集，
                // 界面上看着像没反应（详情页打开后焦点默认就停在这里）
                if (on) { playFromDetail(); return; }
                state.detail.selectedIdx = i;
                renderSourceTabs();
                loadEpisodes(i);
            };
            tabs.appendChild(t);
        });
        // 尚未返回结果的源：灰色不可选
        (pendingSources || []).forEach(name => {
            const t = document.createElement('div');
            t.className = 'source-tab loading';
            t.textContent = name;
            tabs.appendChild(t);
        });
        if (focusedIndex !== null && state.view === 'detail') setFocus(tabs.querySelector('[data-source-index="'+focusedIndex+'"]') || tabs.querySelector('.focusable'), false);
    }

    async function loadEpisodes(idx) {
        const r = state.detail.results[idx];
        const token = detailToken;
        const wrap = document.getElementById('episodes');
        state.detail.episodes = [];
        wrap.innerHTML = `<div style="grid-column:1/-1;color:var(--text-dim)">加载剧集…</div>`;
        try {
            // 自定义源与 player.js 同约定：source=custom + customApi=地址
            let apiParams = '&source=' + encodeURIComponent(r.source_code || '');
            if ((r.source_code || '').startsWith('custom_')) {
                const c = getCustomApiInfo(r.source_code.replace('custom_', ''));
                if (!c) throw new Error('自定义源信息不存在');
                apiParams = '&customApi=' + encodeURIComponent(c.url) +
                    (c.detail ? '&customDetail=' + encodeURIComponent(c.detail) : '') +
                    '&source=custom';
            }
            const res = await fetch(`/api/detail?id=${encodeURIComponent(r.vod_id)}${apiParams}`);
            const data = await res.json();
            // 期间已切换到其他源/其他详情，丢弃过期响应
            if (token !== detailToken || state.detail.selectedIdx !== idx) return;
            const episodes = data.episodes || [];
            const info = data.videoInfo || {};
            state.detail.episodes = episodes;
            state.detail.videoInfo = info;

            // 头部信息：优先复用豆瓣高清封面（Billboard 已下载过同一张，直接命中缓存），回退采集源图
            document.getElementById('detailPoster').src =
                proxyImg(state.detail.doubanCover || info.cover || r.vod_pic);
            document.getElementById('detailTitle').textContent = info.title || r.vod_name || state.query;
            document.getElementById('detailMeta').innerHTML =
                [info.year, info.area, info.type, sourceLabel(r.source_code)].filter(Boolean)
                    .map(x => `<span>${esc(String(x))}</span>`).join('　');
            document.getElementById('detailDesc').textContent =
                (info.desc || '').replace(/<[^>]+>/g, '') || '暂无简介';

            renderEpisodes(episodes, r);
        } catch (e) {
            if (token === detailToken && state.detail.selectedIdx === idx) {
                wrap.innerHTML = `<div style="grid-column:1/-1;color:var(--text-dim)">剧集加载失败</div>`;
            }
            toast('剧集加载失败：' + e.message);
        }
    }

    function renderEpisodes(episodes, r) {
        const wrap = document.getElementById('episodes');
        wrap.innerHTML = '';
        updateEpOrderBtn();
        if (!episodes.length) {
            wrap.innerHTML = `<div style="grid-column:1/-1;color:var(--text-dim)">该源暂无可播放剧集</div>`;
            return;
        }
        const order = [...episodes.keys()];
        if (epReversed) order.reverse();
        const resumeIdx = (state.detail && state.detail.resumeIndex);
        let resumeEl = null;
        order.forEach(i => {
            const ep = document.createElement('div');
            ep.className = 'ep focusable';
            if (episodes.length === 1) ep.innerHTML = icon('play') + ' 播放';
            else ep.textContent = '第' + (i + 1) + '集';
            if (i === resumeIdx) { ep.classList.add('resume'); resumeEl = ep; }
            ep.onclick = () => play(i, r);
            wrap.appendChild(ep);
        });
        // 从历史进来的：焦点直接落在上次看到的那一集，按 OK 就接着看
        setTimeout(() => {if(state.view==='detail'&&!overlayEl&&(!current||!current.isConnected||current.offsetParent===null))setFocus(resumeEl||document.querySelector('#sourceTabs .source-tab.selected')||wrap.querySelector('.ep'));},50);
    }

    function updateEpOrderBtn() {
        const btn = document.getElementById('btnEpOrder');
        if (btn) btn.innerHTML = icon(epReversed ? 'arrowUp' : 'arrowDown') + (epReversed ? ' 正序排列' : ' 倒序排列');
    }

    function toggleEpisodeOrder() {
        epReversed = !epReversed;
        localStorage.setItem('episodesReversed', String(epReversed));   // player.js 同键，播放页选集同步倒序
        if (state.detail && Array.isArray(state.detail.episodes)) {
            renderEpisodes(state.detail.episodes, state.detail.results[state.detail.selectedIdx]);
            setTimeout(() => setFocus(document.getElementById('btnEpOrder')), 60);
        } else updateEpOrderBtn();
    }

    function copyEpisodeLinks() {
        const eps = (state.detail && state.detail.episodes) || [];
        if (!eps.length) { toast('暂无可复制的链接'); return; }
        const text = eps.join('\n');
        const done = () => toast('已复制 ' + eps.length + ' 条播放链接');
        const fallback = () => {
            try {
                const ta = document.createElement('textarea');
                ta.value = text;
                ta.style.position = 'fixed'; ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.select();
                const ok = document.execCommand('copy');
                document.body.removeChild(ta);
                ok ? done() : toast('复制失败，当前环境不支持剪贴板');
            } catch (e) { toast('复制失败，当前环境不支持剪贴板'); }
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(done, fallback);
        } else fallback();
    }

    // ============================================================
    //  7. 播放（复用 player.html，完全一致的播放底层）
    // ============================================================
    // 详情页「直接开播」：接着上次看过的那集，没有记录就从第一集开始
    function playFromDetail() {
        const d = state.detail;
        const r = d && d.results[d.selectedIdx];
        const eps = (d && d.episodes) || [];
        if (!r) return;
        if (!eps.length) { toast('该源暂无可播放剧集，剧集还在加载或此源无内容'); return; }
        const title = (d.videoInfo && d.videoInfo.title) || r.vod_name || state.query;
        let idx = 0;
        // 从历史进来的：那条记录看到第几集是最准的，直接用
        if (eps.length > 1 && d.resumeIndex > 0 && d.resumeIndex < eps.length) {
            idx = d.resumeIndex;
            toast('继续播放 第' + (idx + 1) + '集');
        } else if (eps.length > 1) {
            const last = store.get('viewingHistory', [])
                .filter(h => h && h.title === title && typeof h.episodeIndex === 'number')
                .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))[0];
            if (last && last.episodeIndex > 0 && last.episodeIndex < eps.length) {
                idx = last.episodeIndex;
                toast('继续播放 第' + (idx + 1) + '集');
            }
        }
        play(idx, r);
    }

    function play(index, r) {
        const { episodes, videoInfo } = state.detail;
        const title = (videoInfo && videoInfo.title) || r.vod_name || state.query;
        // 与主项目 player.js 约定一致：localStorage + URL 参数
        try {
            localStorage.setItem('currentEpisodes', JSON.stringify(episodes));
            localStorage.setItem('currentVideoTitle', title);
            localStorage.setItem('currentEpisodeIndex', String(index));
        } catch (e) {}
        const pic = state.detail.doubanCover || (videoInfo && videoInfo.cover) || r.vod_pic || '';
        const showIdentifier = showIdentifierOf(r.source_code, r.vod_id, episodes);
        // 历史里这部剧刚好停在这一集：带上断点接着看（原生播放器优先用本机断点，
        // 这个参数是给网页播放器兜底用的）
        const hist = store.get('viewingHistory', []);
        const prev = Array.isArray(hist)
            ? hist.find(h => sameShow(h, { title, sourceCode: r.source_code || '', showIdentifier }))
            : null;
        const position = (prev && prev.episodeIndex === index)
            ? Math.floor(prev.playbackPosition || 0) : 0;
        state.detail.resumeIndex = index;   // 播完回到本页时「上次看到」标记就落在这一集
        recordHistory({
            title, episodes, episodeIndex: index,
            sourceCode: r.source_code, vodId: r.vod_id, pic, position, showIdentifier,
        });
        const params = new URLSearchParams({
            url: episodes[index],
            title: title,
            index: String(index),
            position: String(position),
            source: r.source_code || '',
            id: r.vod_id || '',
            pic,
            returnUrl: 'index.html'
        });
        window.location.href = 'player.html?' + params.toString();
    }

    // ============================================================
    //  8. 通用弹层：文本输入（软键盘）与选项选择
    // ============================================================
    function getPromptOverlay() {
        let el = document.getElementById('promptOverlay');
        if (!el) {
            el = document.createElement('div');
            el.id = 'promptOverlay';
            el.className = 'tv-center hidden';
            document.body.appendChild(el);
        }
        return el;
    }

    // 软键盘文本输入：promptGate.open(标题, {charset:'text'|'url'}) → Promise<string|null>
    const promptGate = {
        active: false, value: '', upper: false, charset: 'text', resolve: null,
        open(label, opts = {}) {
            return new Promise(res => {
                this.active = true;
                this.value = opts.value || '';
                this.charset = opts.charset || 'text';
                this.upper = false;
                this.resolve = res;
                const el = getPromptOverlay();
                el.classList.remove('hidden');
                el.innerHTML = `
                    <div class="prompt-label">${esc(label)}</div>
                    <div class="search-box" id="promptBox" style="min-width:46vw"></div>
                    <div class="tv-keyboard" id="promptKb" style="max-width:66vw;margin-bottom:0"></div>
                    <div class="msg" style="font-size:1vw">支持物理键盘直接输入 · 返回键删除</div>`;
                this._prevOverlay = overlayEl;   // 支持从筛选浮层等其他弹层内打开
                overlayEl = el;
                this.buildKb();
                this.render();
                setTimeout(() => setFocus(document.querySelector('#promptKb .key')), 50);
            });
        },
        buildKb() {
            const kb = document.getElementById('promptKb');
            kb.innerHTML = '';
            let chars;
            if (this.charset === 'url') {
                chars = [...'abcdefghijklmnopqrstuvwxyz0123456789', ...':/.-_?&=%#@+~'];
                if (this.upper) chars = chars.map(c => c.toUpperCase());
            } else {
                chars = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'];
            }
            chars.forEach(k => kb.appendChild(keyBtn(k, 'key focusable', () => { this.value += k; this.render(); })));
            if (this.charset === 'url') {
                kb.appendChild(keyBtn(this.upper ? 'abc' : 'ABC', 'key focusable', () => {
                    this.upper = !this.upper;
                    this.buildKb();
                    setTimeout(() => setFocus(document.querySelector('#promptKb .key')), 30);
                }));
            }
            kb.appendChild(keyBtn('空格', 'key focusable', () => { this.value += ' '; this.render(); }));
            kb.appendChild(keyBtn('', 'key focusable', () => { this.value = this.value.slice(0, -1); this.render(); }, 'backspace'));
            kb.appendChild(keyBtn('清空', 'key focusable', () => { this.value = ''; this.render(); }));
            kb.appendChild(keyBtn('取消', 'key focusable act', () => this.close(null)));
            kb.appendChild(keyBtn('确定', 'key focusable wide act', () => this.close(this.value.trim()), 'check'));
        },
        render() {
            const b = document.getElementById('promptBox');
            if (b) b.innerHTML = esc(this.value) + '<span class="cursor">|</span>';
        },
        close(result) {
            this.active = false;
            overlayEl = this._prevOverlay || null;
            this._prevOverlay = null;
            getPromptOverlay().classList.add('hidden');
            const r = this.resolve;
            this.resolve = null;
            if (r) r(result);
        },
        onKey(e) {
            switch (e.key) {
                case 'ArrowUp':    e.preventDefault(); navigate('up'); break;
                case 'ArrowDown':  e.preventDefault(); navigate('down'); break;
                case 'ArrowLeft':  e.preventDefault(); navigate('left'); break;
                case 'ArrowRight': e.preventDefault(); navigate('right'); break;
                case 'Enter':      e.preventDefault(); if (current) current.click(); break;
                case 'Backspace':  e.preventDefault(); this.value = this.value.slice(0, -1); this.render(); break;
                case 'Escape': case 'GoBack': case 'BrowserBack':
                    e.preventDefault(); this.close(null); break;
                default:
                    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
                        this.value += e.key;
                        this.render();
                    }
            }
        }
    };

    // 选项选择：optGate.open(标题HTML, [{text,value}], {dismissable}) → Promise<value|null>
    const optGate = {
        active: false, resolve: null, dismissable: true,
        open(labelHtml, options, opts = {}) {
            return new Promise(res => {
                this.active = true;
                this.resolve = res;
                this.dismissable = opts.dismissable !== false;
                const el = getPromptOverlay();
                el.classList.remove('hidden');
                el.innerHTML = `
                    <div class="prompt-label">${labelHtml}</div>
                    <div class="chips" id="optChips" style="justify-content:center"></div>`;
                const box = el.querySelector('#optChips');
                options.forEach(o => box.appendChild(chipBtn(o.text, () => this.close(o.value), o.cls)));
                this._prevOverlay = overlayEl;
                overlayEl = el;
                setTimeout(() => setFocus(box.querySelector('.chip')), 50);
            });
        },
        close(v) {
            this.active = false;
            overlayEl = this._prevOverlay || null;
            this._prevOverlay = null;
            getPromptOverlay().classList.add('hidden');
            const r = this.resolve;
            this.resolve = null;
            if (r) r(v);
        },
        onKey(e) {
            switch (e.key) {
                case 'ArrowUp':    e.preventDefault(); navigate('up'); break;
                case 'ArrowDown':  e.preventDefault(); navigate('down'); break;
                case 'ArrowLeft':  e.preventDefault(); navigate('left'); break;
                case 'ArrowRight': e.preventDefault(); navigate('right'); break;
                case 'Enter':      e.preventDefault(); if (current) current.click(); break;
                case 'Backspace': case 'Escape': case 'GoBack': case 'BrowserBack':
                    e.preventDefault(); if (this.dismissable) this.close(null); break;
            }
        }
    };

    // ============================================================
    //  9. 发现页（豆瓣多维筛选：形态 × 类型 × 地区 × 标签，可组合）
    //     使用 new_search_subjects 接口，genres/countries/tags 参数可叠加
    // ============================================================
    const DISC_FORMS = ['电影', '电视剧', '综艺', '动画', '纪录片'];
    const DISC_SORTS = [['U', '近期热度'], ['S', '高分优先'], ['R', '最新上映']];
    const DISC_GENRES = ['剧情', '喜剧', '动作', '爱情', '科幻', '悬疑', '惊悚', '恐怖', '犯罪', '奇幻', '冒险', '战争', '传记', '历史', '音乐', '家庭'];
    const DISC_COUNTRIES = ['中国大陆', '中国香港', '中国台湾', '美国', '韩国', '日本', '英国', '法国', '德国', '泰国', '印度'];

    // 自定义标签沿用主项目键名（userMovieTags/userTvTags），作为可叠加的附加筛选
    function tagStoreKey() { return state.discover.form === '电影' ? 'userMovieTags' : 'userTvTags'; }
    function getUserTags() {
        const saved = store.get(tagStoreKey(), null);
        return Array.isArray(saved) ? saved : [];
    }
    function saveUserTags(tags) { store.set(tagStoreKey(), tags); }

    // 筛选浮层：网格深处按返回时弹出，滚动位置与数据都不动；
    // 在最下排继续按「下」＝不改筛选收起，焦点落回原卡片；
    // 浮层里按返回＝回主页。之前返回也是「收起回卡片」，结果卡片上再按返回又弹浮层，
    // 用户在发现页无论按多少次返回都出不去。
    const filterGate = {
        active: false, returnEl: null,
        open() {
            this.active = true;
            this.returnEl = current;
            const panel = document.getElementById('discFilters');
            panel.classList.add('overlay');
            overlayEl = panel;
            setFocus(document.querySelector('#discForm .chip'), false);
        },
        close(refocus = true) {
            this.active = false;
            overlayEl = null;
            document.getElementById('discFilters').classList.remove('overlay');
            // 筛选没变 → 原卡片还在，焦点直接落回去；变了（网格已重建）→ 回到新结果第一张
            if (refocus) {
                if (this.returnEl && document.contains(this.returnEl)) setFocus(this.returnEl);
                else setFocus(document.querySelector('#discResults .tv-tile') || document.querySelector('#discForm .chip'));
            }
            this.returnEl = null;
        },
        // 返回键：收起浮层并离开发现页，回到进发现页之前那一页
        leave() {
            this.close(false);
            if (!popView()) showView('home');
        },
        onKey(e) {
            switch (e.key) {
                case 'ArrowUp':    e.preventDefault(); navigate('up'); break;
                case 'ArrowLeft':  e.preventDefault(); navigate('left'); break;
                case 'ArrowRight': e.preventDefault(); navigate('right'); break;
                case 'ArrowDown': {
                    e.preventDefault();
                    const prev = current;
                    navigate('down');
                    if (current === prev) this.close();   // 最下排再按「下」＝收起回到网格
                    break;
                }
                case 'Enter': e.preventDefault(); if (current) current.click(); break;
                case 'Backspace': case 'Escape': case 'GoBack': case 'BrowserBack':
                    e.preventDefault(); this.leave(); break;
            }
        }
    };

    function renderDiscover() {
        const d = state.discover;
        const reload = () => {
            const focusText = current && current.textContent;
            const focusGroup=current&&current.parentElement&&current.parentElement.id;   // 重渲染后焦点回到同一个 chip
            d.pageStart = 0;
            renderDiscover();
            loadDiscover();
            if (focusText) {
                const same = [...document.querySelectorAll('#discFilters .chip')]
                    .find(c => c.textContent === focusText && c.parentElement.id===focusGroup);
                if (same) setFocus(same, false);
            }
        };

        // 形态 + 排序 + 换一批
        const form = document.getElementById('discForm');
        form.innerHTML = '';
        DISC_FORMS.forEach(f => form.appendChild(chipBtn(f, () => {
            if (d.form === f) return;
            d.form = f;
            reload();
        }, d.form === f ? 'on' : '')));
        const sort=document.getElementById('discSort');sort.textContent='';
        DISC_SORTS.forEach(([key, name]) => sort.appendChild(chipBtn(name, () => {
            if (d.sort === key) return;
            d.sort = key;
            reload();
        }, d.sort === key ? 'on' : '')));

        // 类型（与地区可组合）
        const g = document.getElementById('discGenre');
        g.innerHTML = '';
        g.appendChild(chipBtn('全部', () => { if (d.genre) { d.genre = ''; reload(); } }, d.genre === '' ? 'on' : ''));
        DISC_GENRES.forEach(x => g.appendChild(chipBtn(x, () => {
            d.genre = d.genre === x ? '' : x;
            reload();
        }, d.genre === x ? 'on' : '')));

        // 地区
        const c = document.getElementById('discCountry');
        c.innerHTML = '';
        c.appendChild(chipBtn('全部', () => { if (d.country) { d.country = ''; reload(); } }, d.country === '' ? 'on' : ''));
        DISC_COUNTRIES.forEach(x => c.appendChild(chipBtn(x, () => {
            d.country = d.country === x ? '' : x;
            reload();
        }, d.country === x ? 'on' : '')));

        const summary=document.getElementById('discSummary');
        summary.textContent=[d.form,d.genre||'全部类型',d.country||'全部地区'].join(' · ');
        document.querySelectorAll('#discFilters .chip').forEach(el=>{el.setAttribute('role','button');el.setAttribute('aria-pressed',String(el.classList.contains('on')));});
        // Initial load is owned by showView; reload owns subsequent requests.
    }

    // 追加式加载：append=true 时把下一批 20 条接到网格尾部（焦点滚到底自动触发）。
    // 防累计卡顿：按 id 去重、数量硬上限、CSS content-visibility 跳过屏外渲染。
    const DISC_MAX_ITEMS = 240;

    const discoverCache=new Map();
    async function loadDiscover(append) {
        const d = state.discover;
        const box = document.getElementById('discResults');
        if (d.loading && append) return;
        const requestId=d.requestId=(d.requestId||0)+1;
        const active=()=>d.requestId===requestId;
        d.loading = true;
        d.pendingReload=false;
        // append 时不亮遮罩（滚到底自动续加载），也就无从取消
        let gen = null;
        if (!append) {
            d.pageStart = 0;
            d.done = false;
            d.seen = new Set();
            document.getElementById('viewDiscover').scrollTop = 0;   // 新筛选从头看
            box.innerHTML='<div style="grid-column:1/-1;color:var(--text-dim);padding:2vw" role="status">正在加载推荐…</div>';
        }
        try {
            const tagsParam = d.form;
            const url =
                `https://movie.douban.com/j/new_search_subjects?sort=${d.sort}&range=0,10` +
                `&tags=${encodeURIComponent(tagsParam)}` +
                (d.genre ? `&genres=${encodeURIComponent(d.genre)}` : '') +
                (d.country ? `&countries=${encodeURIComponent(d.country)}` : '') +
                `&start=${d.pageStart}`;
            const cached=discoverCache.get(url);
            const data=cached&&Date.now()-cached.time<300000?cached.data:await fetchDoubanData(url);
            if(!cached||data!==cached.data){if(discoverCache.size>=40)discoverCache.delete(discoverCache.keys().next().value);discoverCache.set(url,{data,time:Date.now()});}
            // 已取消：结果直接丢弃，原来的网格内容保持不动
            if (!active()) return;
            // 去重（豆瓣分页偶有条目重叠）
            const subs = ((data && data.data) || []).filter(it => {
                const key = it.id || it.title;
                if (!key || d.seen.has(key)) return false;
                d.seen.add(key);
                return true;
            });
            if (!append) box.innerHTML = '';
            if (!subs.length) {
                d.done = true;
                if (!append) {
                    box.innerHTML = `<div style="grid-column:1/-1;color:var(--text-dim);padding:2vw">该筛选组合暂无内容，换个条件试试</div>`;
                } else toast('已加载全部内容');
                return;
            }
            d.pageStart += 20;
            subs.forEach(item => box.appendChild(makeCard(item, true)));
            if (box.children.length >= DISC_MAX_ITEMS) {
                d.done = true;
                toast(`已加载 ${box.children.length} 条，建议用筛选缩小范围`);
            }
        } catch (e) {
            if(!active())return;
            if (!append) {
                box.innerHTML = `<div style="grid-column:1/-1;color:var(--text-dim);padding:2vw">加载失败（网络/代理问题），换个条件或稍后再试</div>`;
            } else toast('加载更多失败，稍后再试');
        } finally {
            if(active())d.loading=false;
        }
    }

    // ============================================================
    //  10. 设置页（采集源 / 自定义源 / 开关 / 历史与配置）
    // ============================================================
    function renderSettings() {
        renderSrcChips();
        renderCustomChips();
        renderLiveSourceChips();
        const lan=document.getElementById("lanSourceChips");lan.textContent="";lan.appendChild(chipBtn("检测源",checkVodSources,null,"check"));lan.appendChild(chipBtn(window.AndroidTV&&window.AndroidTV.phoneConfigInfo?"局域网配置":"片源管理",openPhoneConfiguration,null,"upload"));
        renderToggleChips();
        renderDataChips();
    }

    function renderSrcChips() {
        const sel = new Set(getSelected());
        const entries = Object.entries(window.API_SITES || {}).filter(([k]) => k !== 'custom');
        const act = document.getElementById('srcActions');
        act.innerHTML = '';
        act.appendChild(chipBtn('全选普通源', () => {
            const normal = entries.filter(([, s]) => !s.adult).map(([k]) => k);
            setSelected(normal.concat(getSelected().filter(k => k.startsWith('custom_'))));
            renderSettings();
        }, null, 'check'));
        act.appendChild(chipBtn('全不选', () => {
            setSelected([]);
            renderSettings();
        }, null, 'close'));

        const box = document.getElementById('srcChips');
        box.innerHTML = '';
        act.appendChild(chipBtn('选择采集源',()=>{box.hidden=!box.hidden;if(!box.hidden)setFocus(box.querySelector('.chip'));},null));
        entries.forEach(([key, site]) => {
            if (site.adult && (typeof HIDE_BUILTIN_ADULT_APIS !== 'undefined') && HIDE_BUILTIN_ADULT_APIS) return;
            box.appendChild(chipBtn(
                site.name + (site.adult ? ' ⚠18+' : ''),
                () => toggleSource(key),
                sel.has(key) ? 'on' : '',
                sel.has(key) ? 'check' : null));
        });
        document.getElementById('srcCount').textContent = `（已选 ${getSources().length} 个）`;
    }

    function toggleSource(key) {
        const sel = getSelected();
        setSelected(sel.includes(key) ? sel.filter(k => k !== key) : sel.concat(key));
        syncYellowFilterWithAdult();
        renderSettings();
        setTimeout(() => {   // 重渲染后焦点回到该源
            const target = [...document.querySelectorAll('#srcChips .chip, #customChips .chip')]
                .find(c => c.textContent.trim().startsWith(
                    key.startsWith('custom_') ? (getCustomAPIs()[+key.slice(7)] || {}).name || '' : API_SITES[key].name));
            if (target) setFocus(target);
        }, 60);
    }

    // 与电视同局域网的手机可扫码管理片源；数据直接同步本机 localStorage。
    async function openPhoneConfiguration() {
        if (!window.AndroidTV || !window.AndroidTV.phoneConfigInfo) {
            location.href=new URL('mobile-config.html?mode=web',location.href).href;
            return;
        }
        let info;
        try { info = JSON.parse(window.AndroidTV.phoneConfigInfo()); }
        catch (e) { toast('启动扫码服务失败'); return; }
        if (!info || info.error || !info.url || !info.qr || !info.desktopUrl) {
            toast((info && info.error) || '电视网络暂不可用，请检查局域网');
            return;
        }
        await optGate.open(
            '<div style="font-weight:800;font-size:1.35em;color:#fff;margin-bottom:12px">局域网片源管理</div>' +
            '<div style="display:flex;justify-content:center;margin:8px auto 10px">' +
            '<img style="width:200px;height:200px;max-height:39vh;background:#fff;padding:8px;border-radius:6px" src="' + esc(info.qr) + '" alt="片源管理二维码"></div>' +
            '<div style="font-size:.75em;color:#bbb;line-height:1.6">手机扫码，或电脑浏览器直接打开下方地址。<br>电脑、手机与电视需连接同一局域网。</div>' +
            '<div style="font-size:.85em;color:#fff;margin-top:9px">电脑访问：' + esc(info.desktopUrl) + '</div>',
            [{ text: '关闭', value: true }]);
    }

    // 手机提交新配置后直接刷新电视片源状态，不必退出或重装应用。
    window.velioraReloadSources = function () {
        syncYellowFilterWithAdult();
        liveCache = null; liveGeneration++; liveBusy=false;
        if (state.view === 'settings') renderSettings();
        if (state.view === 'live') renderLive(true);
        toast('片源配置已同步');
    };

    async function checkVodSources(){
        const entries=getCustomAPIs().map(s=>({...s,kind:'vod'})).concat((store.get('liveSources',[])||[]).map(s=>({...s,kind:'live'})));
        if(!entries.length){toast('暂无自定义源');return;}
        const results=[];
        const task=optGate.open('<div>全部自定义源检测</div><div id="sourceHealth" style="max-height:50vh;overflow:auto;font-size:1.1vw;text-align:left;margin-top:2vh">正在检测…</div>',[{text:'关闭',value:true}]);
        boundedMap(entries,4,async(s)=>{
            let status='连接失败或超时';
            try{const url=new URL(s.url);if(s.kind==='vod'){url.searchParams.set('ac','videolist');url.searchParams.set('pg','1');}if(s.kind==='live'){status=(await readLivePlaylist(s.url)).length?'列表可用':'已连接，列表为空或格式错误';}else{const raw=await fetchProxyText(url.toString(),15000,true);status='已连接，格式错误';const data=JSON.parse(raw);if(Array.isArray(data.list))status=data.list.length?'接口可用':'接口可达但无内容';}}catch(e){status=e.name==='AbortError'?'连接超时':e.message||'连接失败';}
            results.push(esc(s.name)+' · '+(s.kind==='live'?'直播':'点播')+'：'+status);
            const el=document.getElementById('sourceHealth');if(el)el.innerHTML=results.join('<br>');
        });
        await task;
        if(state.view==='settings')setFocus(document.querySelector('#lanSourceChips .chip'),false);
    }
    let customDelMode = false;
    function renderCustomChips() {
        const box=document.getElementById('customChips');box.textContent='';
        const sel=new Set(getSelected()),customs=getCustomAPIs();
        customs.forEach((api,i)=>{
            const key='custom_'+i;
            box.appendChild(chipBtn(api.name+(api.isAdult?' ⚠18+':''),async()=>{
                const action=await optGate.open(esc(api.name),[{text:sel.has(key)?'停用':'启用',value:'toggle'},{text:'删除',value:'delete',cls:'warn'},{text:'取消',value:'cancel'}]);
                if(action==='toggle')toggleSource(key);
                else if(action==='delete'){const ok=await optGate.open('确认删除该点播源？',[{text:'删除',value:true,cls:'warn'},{text:'取消',value:false}]);if(ok){removeCustomSource(i);renderSettings();setFocus(document.querySelector('#customChips .chip')||document.querySelector('#lanSourceChips .chip'));}}
            },sel.has(key)?'on':'',sel.has(key)?'check':null));
        });
        if(!customs.length){const hint=document.createElement('span');hint.className='chips-label';hint.textContent='暂无点播源';box.appendChild(hint);}
    }

    function renderLiveSourceChips() {
        const box=document.getElementById('liveSourceChips');box.textContent='';
        const sources=store.get('liveSources',[]);
        const list=Array.isArray(sources)?sources:[];
        list.forEach((s,i)=>{
            box.appendChild(chipBtn(s.name||'直播源 '+(i+1),async()=>{
                const action=await optGate.open(esc(s.name||'直播源'),[{text:s.enabled===false?'启用':'停用',value:'toggle'},{text:'编辑',value:'edit'},{text:'删除',value:'delete',cls:'warn'},{text:'取消',value:'cancel'}]);
                if(action==='toggle')s.enabled=s.enabled===false;
                else if(action==='edit'){const name=await promptGate.open('新的直播源名称');if(!name)return;const url=await promptGate.open('新的直播列表地址',{charset:'url'});if(!url||!/^https?:\/\//i.test(url)){toast('请输入有效地址');return;}s.name=name;s.url=url;}
                else if(action==='delete'){const ok=await optGate.open('确认删除该直播源？',[{text:'删除',value:true,cls:'warn'},{text:'取消',value:false}]);if(!ok)return;list.splice(i,1);}
                else return;
                store.set('liveSources',list);liveCache=null;liveGeneration++;liveBusy=false;renderLiveSourceChips();setFocus(box.querySelector('.chip'));
            },s.enabled===false?'':'on',s.enabled===false?null:'check'));
        });
        if(!list.length){const hint=document.createElement('span');hint.className='chips-label';hint.textContent='暂无直播源';box.appendChild(hint);}
    }

    async function addCustomSource() {
        const name = await promptGate.open('自定义源名称');
        if (!name) return;
        let url = await promptGate.open('API 地址（如 https://example.com/api.php/provide/vod）', { charset: 'url' });
        if (!url) return;
        url = url.replace(/\/+$/, '');
        if (!/^https?:\/\/.+/.test(url)) { toast('地址需以 http:// 或 https:// 开头'); return; }
        const isAdult = await optGate.open('该源的内容类型？', [
            { text: '普通资源站', value: false },
            { text: '成人资源站 ⚠', value: true, cls: 'warn' },
        ]);
        if (isAdult === null) return;
        const apis = getCustomAPIs();
        if(apis.some(s=>s.url===url)){toast('该片源已存在');return;}
        apis.push({ name, url, isAdult });
        store.set('customAPIs', apis);
        setSelected(getSelected().concat('custom_' + (apis.length - 1)));
        syncYellowFilterWithAdult();
        toast('已添加自定义源：' + name);
        renderSettings();
        setTimeout(() => setFocus(document.querySelector('#customChips .chip')), 60);
    }

    function removeCustomSource(idx) {
        const apis = getCustomAPIs();
        apis.splice(idx, 1);
        store.set('customAPIs', apis);
        // 删除后 custom_N 序号前移，重新映射 selectedAPIs
        const sel = [];
        getSelected().forEach(k => {
            if (!k.startsWith('custom_')) { sel.push(k); return; }
            const i = parseInt(k.slice(7), 10);
            if (i < idx) sel.push(k);
            else if (i > idx) sel.push('custom_' + (i - 1));
        });
        setSelected(sel);
        if (!apis.length) customDelMode = false;
        renderSettings();
        setTimeout(() => setFocus(document.querySelector('#customChips .chip')), 60);
    }

    function renderToggleChips() {
        const box = document.getElementById('toggleChips');
        box.innerHTML = '';
        const adult = hasAdultSelected();

        const yellowOn = localStorage.getItem('yellowFilterEnabled') === 'true';
        box.appendChild(chipBtn(`黄色内容过滤：${yellowOn ? '开' : '关'}`, () => {
            if (adult) { toast('已选择成人源，过滤功能不可用'); return; }
            localStorage.setItem('yellowFilterEnabled', yellowOn ? 'false' : 'true');
            renderToggleChips();
            setTimeout(() => setFocus(document.querySelector('#toggleChips .chip')), 60);
        }, (yellowOn ? 'on' : '') + (adult ? ' disabled' : '')));

        const adOn = localStorage.getItem(PLAYER_CONFIG.adFilteringStorage) !== 'false';
        box.appendChild(chipBtn(`分片广告过滤：${adOn ? '开' : '关'}`, () => {
            localStorage.setItem(PLAYER_CONFIG.adFilteringStorage, adOn ? 'false' : 'true');
            renderToggleChips();
            setTimeout(() => setFocus(document.querySelectorAll('#toggleChips .chip')[1]), 60);
        }, adOn ? 'on' : ''));

        const dbOn = localStorage.getItem('doubanEnabled') !== 'false';
        box.appendChild(chipBtn(`首页豆瓣推荐：${dbOn ? '开' : '关'}`, () => {
            localStorage.setItem('doubanEnabled', dbOn ? 'false' : 'true');
            state.homeStale = true;
            renderToggleChips();
            setTimeout(() => setFocus(document.querySelectorAll('#toggleChips .chip')[2]), 60);
        }, dbOn ? 'on' : ''));
    }

    function renderDataChips() {
        const box = document.getElementById('dataChips');
        box.innerHTML = '';
        box.appendChild(chipBtn('清空观看历史', async () => {
            const ok = await optGate.open('确定清空全部观看历史？', [
                { text: '取消', value: null },
                { text: '清空', value: true, cls: 'warn' },
            ]);
            if (!ok) return;
            localStorage.removeItem('viewingHistory');
            localStorage.removeItem(LAST_PLAYED_KEY);
            lastPlayed = null;
            toast('观看历史已清空');
        }, 'warn', 'del'));
        box.appendChild(chipBtn('清空搜索历史', () => {
            localStorage.removeItem(SEARCH_HISTORY_KEY);
            renderSearchHistoryChips();
            toast('搜索历史已清空');
        }, 'warn', 'del'));

    }

    // ---------- 配置导入 / 导出（格式与上游 app.js 完全兼容） ----------
    async function sha256Hex(str) {
        if (window._jsSha256) return window._jsSha256(str);
        return await window.sha256(str);
    }

    async function exportConfig() {
        const items = {};
        ['selectedAPIs', 'customAPIs', 'liveSources', 'yellowFilterEnabled', 'adFilteringEnabled',
         'doubanEnabled', 'hasInitializedDefaults', 'viewingHistory', SEARCH_HISTORY_KEY]
            .forEach(key => {
                const v = localStorage.getItem(key);
                if (v !== null) items[key] = v;
            });
        const times = Date.now().toString();
        const config = { name: '光屿-Settings', time: times, cfgVer: '1.0.0', data: items };
        config.hash = await sha256Hex(JSON.stringify(config.data));
        const blob = new Blob([JSON.stringify(config)], { type: 'text/plain;charset=utf-8' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = '光屿-Settings_' + times + '.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        toast('配置已导出');
    }

    async function applyImportedConfig(config) {
        // 兼容改名前导出的 LibreTV-Settings 备份
        if (!config || !['光屿-Settings', 'Veliora-Settings', 'LibreTV-Settings'].includes(config.name)) throw new Error('配置文件格式不正确');
        const dataHash = await sha256Hex(JSON.stringify(config.data));
        if (dataHash !== config.hash) throw new Error('配置文件哈希值不匹配');
        for (const item in config.data) localStorage.setItem(item, config.data[item]);
        toast('配置导入成功，即将刷新页面');
        setTimeout(() => window.location.reload(), 1500);
    }

    async function importConfigFromUrl() {
        const url = await promptGate.open('配置文件 URL', { charset: 'url' });
        if (!url) return;
        const gen = beginLoading('正在导入配置…');
        try {
            const res = await fetch(url, { mode: 'cors', headers: { 'Accept': 'application/json' } });
            if (loadingCancelled(gen)) return;         // 取消了就不落盘，也不 reload
            if (!res.ok) throw new Error('获取配置文件失败');
            const json = await res.json();
            if (loadingCancelled(gen)) return;
            await applyImportedConfig(json);
        } catch (e) {
            toast('导入失败：' + e.message);
        } finally { hideLoading(); }
    }

    function bindImportFile() {
        const input = document.getElementById('importFileInput');
        if (!input) return;
        input.addEventListener('change', async () => {
            const file = input.files && input.files[0];
            input.value = '';
            if (!file) return;
            try {
                if (file.size > 1024 * 1024 * 10) throw new Error('文件大小超过 10MB');
                const text = await file.text();
                await applyImportedConfig(JSON.parse(text));
            } catch (e) {
                toast('导入失败：' + (e.message || '文件格式错误'));
            }
        });
    }

    // ============================================================
    //  11. 免责声明（首次使用展示，hasSeenDisclaimer 与上游同键）
    // ============================================================
    async function maybeShowDisclaimer() {
        if (localStorage.getItem('hasSeenDisclaimer')) return;
        await optGate.open(`
            <div class="disclaimer-text">
                <h3>使用声明</h3>
                <p><b>服务性质：</b>光屿 仅提供视频搜索服务，不直接提供、存储或上传任何视频内容，所有搜索结果均来自第三方公开接口。</p>
                <p><b>用户责任：</b>使用本服务时须遵守相关法律法规，不得利用搜索结果从事侵权行为。</p>
                <p><b>内容过滤：</b>可在「设置」中开启黄色内容过滤与广告过滤。</p>
            </div>`,
            [{ text: '我已阅读并同意', value: true }],
            { dismissable: false });
        localStorage.setItem('hasSeenDisclaimer', 'true');
    }

    // ============================================================
    //  12. 密码门（遥控器可操作，复用 password.js）
    // ============================================================
    const pwGate = {
        active: false,
        value: '',
        onKey() {},
        open() {
            if (!window.isPasswordProtected || !isPasswordProtected()) return;
            if (isPasswordVerified && isPasswordVerified()) return;
            this.active = true;
            const c = document.getElementById('loading');
            overlayEl = c;
            c.classList.remove('hidden');
            c.innerHTML = `
                <div style="font-size:1.6vw;font-weight:800">需要访问密码</div>
                <div class="search-box" id="pwBox" style="min-width:40vw;text-align:center">
                    <span class="cursor">|</span></div>
                <div class="tv-keyboard" id="pwKb" style="max-width:60vw"></div>`;
            buildPwKeyboard();
            setTimeout(() => setFocus(document.querySelector('#pwKb .key')), 50);
            this.onKey = (e) => {
                switch (e.key) {
                    case 'ArrowUp': e.preventDefault(); navigate('up'); break;
                    case 'ArrowDown': e.preventDefault(); navigate('down'); break;
                    case 'ArrowLeft': e.preventDefault(); navigate('left'); break;
                    case 'ArrowRight': e.preventDefault(); navigate('right'); break;
                    case 'Enter': e.preventDefault(); if (current) current.click(); break;
                    case 'Backspace': case 'Escape':
                        e.preventDefault(); this.value = this.value.slice(0, -1); this.render(); break;
                }
            };
        },
        render() {
            const b = document.getElementById('pwBox');
            if (b) b.innerHTML = (this.value ? '•'.repeat(this.value.length) : '') + '<span class="cursor">|</span>';
        },
        async submit() {
            const ok = await verifyPassword(this.value);
            if (ok) {
                this.active = false;
                overlayEl = null;
                document.dispatchEvent(new CustomEvent('passwordVerified'));
                const c = document.getElementById('loading');
                c.classList.add('hidden');
                c.innerHTML = LOADING_HTML;   // 还原 spinner 结构，showLoading 才有 #loadingMsg 可用
                toast('验证成功');
                boot();
            } else { this.value = ''; this.render(); toast('密码错误'); }
        }
    };
    function buildPwKeyboard() {
        const kb = document.getElementById('pwKb');
        kb.innerHTML = '';
        [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'].forEach(k => {
            const el = document.createElement('div');
            el.className = 'key focusable';
            el.textContent = k;
            el.onclick = () => { pwGate.value += k.toLowerCase(); pwGate.render(); };
            // 允许大小写：默认小写，长按无意义；密码多为小写/数字，够用
            kb.appendChild(el);
        });
        kb.appendChild(keyBtn('', 'key focusable', () => { pwGate.value = pwGate.value.slice(0, -1); pwGate.render(); }, 'backspace'));
        kb.appendChild(keyBtn('确定', 'key focusable wide act', () => pwGate.submit(), 'check'));
    }

    function ensureVerified() {
        if (window.isPasswordProtected && isPasswordProtected() &&
            !(isPasswordVerified && isPasswordVerified())) {
            pwGate.open();
            return false;
        }
        return true;
    }

    // ============================================================
    //  13. 工具：加载 / 提示 / 时钟
    // ============================================================
    // 注意：#loading 容器被密码门借用过（pwGate.open 会把里面的 spinner 结构整体换成密码键盘），
    // 验证成功前 #loadingMsg 是不存在的。这里必须容错重建，否则 showLoading 抛 TypeError，
    // 会把调用它的搜索/发现/详情整条流程静默中断（此前搜索点了没反应就是这个原因）。
    // 加载遮罩是全屏的（.tv-center 铺满 inset:0），但它此前不吃按键：转圈期间按方向键是在
    // 看不见的界面上挪焦点，按返回更是直接把底下那层界面退掉了 —— 用户看到的就是
    // 「遮罩没关，被遮住的界面自己返回了」。所以比照 optGate / pwGate 把它也做成一道门。
    const loadingGate = {
        active: false,
        // 取消时自增：仍在飞的请求回来后一对号，发现这轮已被放弃就不再渲染，
        // 免得用户已经退出去了，几秒后结果又把界面顶掉
        token: 0,
        // 遮罩是不是真盖着：active 标志万一被异常路径漏掉，以 DOM 为准，别把 App 按死
        isUp() {
            const c = document.getElementById('loading');
            return this.active && !!c && !c.classList.contains('hidden');
        },
        onKey(e) {
            if (!this.isUp()) { this.active = false; return false; }   // 交还按键
            e.preventDefault();
            if (e.key === 'Backspace' || e.key === 'Escape' ||
                e.key === 'GoBack' || e.key === 'BrowserBack') {
                cancelLoading();
            }
            return true;   // 其余键一律吞掉：遮罩盖着时不该操作底下的界面
        }
    };
    function beginLoading(msg) { showLoading(msg); return loadingGate.token; }
    function loadingCancelled(gen) { return gen !== loadingGate.token; }
    function cancelLoading() { loadingGate.token++; hideLoading(); }

    const LOADING_HTML = '<div class="tv-spinner"></div><div class="msg" id="loadingMsg">加载中…</div>';
    function showLoading(msg) {
        if (pwGate.active) return;                 // 密码门正开着，别把它盖掉
        const c = document.getElementById('loading');
        if (!c) return;
        let m = document.getElementById('loadingMsg');
        if (!m) { c.innerHTML = LOADING_HTML; m = document.getElementById('loadingMsg'); }
        if (m) m.textContent = msg || '加载中…';
        c.classList.remove('hidden');
        loadingGate.active = true;
    }
    function hideLoading() {
        loadingGate.active = false;   // 早退分支也要落，否则按键会被一直吞掉
        if (pwGate.active) return;
        const c = document.getElementById('loading');
        if (c) c.classList.add('hidden');
    }

    let toastTimer;
    function toast(msg) {
        const t = document.getElementById('toast');
        t.textContent = msg;
        t.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
    }

    function tickClock() {
        const d = new Date();
        const hh = String(d.getHours()).padStart(2, '0');
        const mm = String(d.getMinutes()).padStart(2, '0');
        document.getElementById('clock').textContent = `${hh}:${mm}`;
    }

    // ============================================================
    //  14. 顶部导航绑定 + 启动
    // ============================================================

    // 直播独立配置；不参与点播聚合搜索。
    let liveUpdatedAt=0, liveActiveSignature='', liveCache = null, liveGeneration = 0, liveGroup = '全部', liveBusy=false, liveLimit=32;
    async function readLivePlaylist(url) {
        if(!window.AndroidTV)return parseLiveList(await fetchProxyText(url,15000,true),url);
        const controller=new AbortController();
        const timer=setTimeout(()=>controller.abort(),18000);
        try{
            const response=await fetch('/native-playlist?url='+encodeURIComponent(url),{signal:controller.signal,cache:'no-store'});
            const raw=await response.text();
            if(!response.ok){let message='HTTP '+response.status;try{message=JSON.parse(raw).error||message;}catch(e){}throw Error(message);}
            return parseLiveList(raw,response.headers.get('X-Playlist-URL')||url);
        }finally{clearTimeout(timer);}
    }
    function parseLiveList(text, baseUrl) {
        const channels=[];
        let pending=null,txtGroup='';
        const resolve=(value)=>{
            value=String(value||'').trim();
            if(!value)return '';
            if(/^https?:\/\/[^\s/]+/i.test(value))return value;
            if(!baseUrl||/^[a-z][a-z0-9+.-]*:/i.test(value))return '';
            try{const u=new URL(value,baseUrl);return /^https?:$/.test(u.protocol)?u.href:'';}catch(e){return '';}
        };
        const input=String(text||'').replace(/^\uFEFF/,'');
        if(/^[\s]*</.test(input)||/#EXT-X-(?:TARGETDURATION|STREAM-INF|MEDIA-SEQUENCE):/i.test(input))return channels;
        for(const raw of input.split(/\r\n|\n|\r/)){
            const line=raw.trim();if(!line)continue;
            if(/^#EXTINF:/i.test(line)){
                const attr=(key)=>{const match=line.match(new RegExp(key+'\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')','i'));return match?(match[1]||match[2]||''):'';};
                let quoted='',at=-1;
                for(let i=0;i<line.length;i++){const ch=line[i];if(quoted){if(ch===quoted)quoted='';}else if(ch==='"'||ch==="'")quoted=ch;else if(ch===','){at=i;break;}}
                pending={name:(at>=0?line.slice(at+1).trim():'')||attr('tvg-name'),group:attr('group-title'),logo:resolve(attr('tvg-logo')),id:attr('tvg-id')};
            }else if(/^#EXTGRP:/i.test(line)&&pending){pending.group=line.slice(8).trim();}
            else if(!line.startsWith('#')){
                if(pending){const url=resolve(line);if(url&&pending.name)channels.push({...pending,url});pending=null;continue;}
                if(/[,，]\s*#genre#$/i.test(line)){txtGroup=line.split(/[,，]/)[0].trim();continue;}
                const at=line.search(/[,，]/);if(at>0){const name=line.slice(0,at).trim();const url=resolve(line.slice(at+1));if(name&&url)channels.push({name,group:txtGroup,url});}
            }
        }
        return channels;
    }
    function liveCategory(c) {
        const name=c.name||'', group=c.group||'', id=c.id||'';
        if(/CCTV|央视|中央电视|中央台|CGTN/i.test(name))return '央视';
        if(/海外|国际频道|港澳台|香港|澳门|台湾|国外|欧美|日韩|东南亚|美国|英国|法国|德国|日本|韩国|新加坡|马来西亚|菲律宾|foreign|international|BBC|CNN|FOX|AL JAZEERA|NHK|DW NEWS|TVB|HBO|ABC NEWS|CBS|NBC|SKY NEWS|ESPN|KBS|SBS|MBC|RTÉ|France 24/i.test(name+' '+group)||/\.(us|uk|gb|hk|tw|mo|jp|kr|sg|my|ph|fr|de|au|ca)$/i.test(id))return '海外';
        if(/卫视/.test(name))return '卫视';
        if(/地方|省台|市台|县台|地市|北京|天津|上海|重庆|河北|河南|山东|山西|陕西|甘肃|青海|宁夏|新疆|西藏|内蒙古|辽宁|吉林|黑龙江|江苏|浙江|安徽|福建|江西|湖北|湖南|广东|广西|海南|四川|贵州|云南|厦门|深圳|广州|杭州|南京|福州|成都|青岛|苏州|宁波|泉州|温州|济南|武汉|长沙|综合频道|公共频道|都市频道|民生频道/.test(name+' '+group))return '地方台';
        if(/卫视/.test(group))return '卫视';
        if(/央视|中央电视/.test(group))return '央视';
        return '其他';
    }

    function logoName(s) { return String(s||'').normalize('NFKC').toLowerCase().replace(/(?:超高清|高清|标清|\b(?:uhd|fhd|hd|sd|4k|8k)\b)/gi,'').replace(/[\s\-_.·:：()（）\[\]【】]/g,''); }
    async function enrichLiveLogos(channels, generation) {
        const key='liveLogoMatchesV1';
        let saved={};try{saved=JSON.parse(localStorage.getItem(key)||'{}')||{};}catch(e){}
        const now=Date.now();
        const originalCategories=channels.map(c=>c.category);
        const cacheKey=c=>c.id||c.name+'|'+c.group;
        const apply=(c,v)=>{if(!v)return;c.databaseLogo=v.logo||'';if(v.country&&v.country!=='CN'&&c.category!=='央视')c.category='海外';else if(v.country==='CN'&&c.category==='其他'&&v.subdivision)c.category='地方台';};
        channels.forEach(c=>{const v=saved[cacheKey(c)];if(v&&now-v.time<604800000)apply(c,v);});
        const missing=channels.filter(c=>!saved[cacheKey(c)]||now-saved[cacheKey(c)].time>=604800000);
        if(missing.length){
            try{
                const [rawChannels,rawLogos]=await Promise.all(['channels','logos'].map(n=>fetchProxyText('https://iptv-org.github.io/api/'+n+'.json',20000)));
                const records=JSON.parse(rawChannels), logos=JSON.parse(rawLogos);
                const ids=new Map(), names=new Map(), images=new Map();
                for(const l of logos){if(l.channel&&/^https?:\/\//i.test(l.url||'')&&!images.has(l.channel))images.set(l.channel,l.url);}
                for(const c of records){ids.set(String(c.id).toLowerCase(),c);for(const n of [c.name,...(c.alt_names||[])]){const k=logoName(n);if(!k)continue;const list=names.get(k)||[];if(!list.includes(c))list.push(c);names.set(k,list);}}
                for(const c of missing){let match=ids.get(String(c.id||'').toLowerCase());if(!match){let candidates=names.get(logoName(c.name))||[];if(candidates.length>1&&['央视','卫视','地方台'].includes(c.category))candidates=candidates.filter(x=>x.country==='CN');if(candidates.length===1)match=candidates[0];}if(match){const v={logo:images.get(match.id)||'',country:match.country,subdivision:match.subdivision,time:now};saved[cacheKey(c)]=v;apply(c,v);}}
                try{localStorage.setItem(key,JSON.stringify(Object.fromEntries(Object.entries(saved).sort((a,b)=>b[1].time-a[1].time).slice(0,2000))));}catch(e){}
            }catch(e){}
        }
        if(generation!==liveGeneration||state.view!=='live')return;
        if(channels.some((c,i)=>c.category!==originalCategories[i])){
            const focused=current&&current.closest&&current.closest('.live-channel');
            const index=focused&&focused.dataset.liveIndex;
            renderLiveChannels();
            if(focused){const next=[...document.querySelectorAll('#liveChannels .live-channel')].find(b=>b.dataset.liveIndex===index);setFocus(next||document.querySelector('#liveChannels .focusable')||document.querySelector('#liveFilters .on')||document.querySelector('#liveFilters .focusable'),false);}
            return;
        }
        // Update existing cards in place so remote focus is not destroyed.
        document.querySelectorAll('#liveChannels .live-channel').forEach(b=>{const c=channels[Number(b.dataset.liveIndex)];if(c){const cover=b.querySelector('.live-cover');if(cover&&!cover.querySelector('img'))attachLiveLogo(cover,c,cover.querySelector('.live-fallback'));}});
    }
    function attachLiveLogo(cover,c,fallback){
        const urls=()=>[...new Set([c.logo,c.databaseLogo].filter(x=>/^https?:\/\//i.test(x||'')))];
        const tried=new Set();
        if(!urls().length)return;
        const img=document.createElement('img');img.alt='';img.loading='lazy';img.decoding='async';
        img.onload=()=>{if(fallback)fallback.hidden=true;};
        const next=()=>{const url=urls().find(u=>!tried.has(u));if(url){tried.add(url);img.src=url;}else img.remove();};
        img.onerror=next;next();cover.appendChild(img);
    }
    function renderLiveChannels() {
        const box = document.getElementById('liveChannels');
        box.textContent = '';
        const channels = (liveCache || []).map((c,index)=>({c,index})).filter(({c})=>liveGroup==='全部'||c.category===liveGroup);
        const fragment = document.createDocumentFragment();
        channels.slice(0,liveLimit).forEach(({c,index})=>{
            const b = document.createElement('button');
            b.className = 'live-channel focusable';b.dataset.liveIndex=String(index);
            const cover=document.createElement('div');cover.className='live-cover';
            const fallback=document.createElement('div');fallback.className='live-fallback';fallback.textContent=c.name;cover.appendChild(fallback);
            attachLiveLogo(cover,c,fallback);
            const title=document.createElement('strong');title.textContent=c.name;
            const sub=document.createElement('span');sub.textContent=c.category+' · '+c.urls.length+' 条线路';
            b.append(cover,title,sub);
            b.onclick = async ()=>{
                let url = c.urls[0];
                if (c.urls.length>1) url = await optGate.open(esc(c.name)+' · 选择线路',c.urls.map((v,i)=>({text:'线路 '+(i+1),value:v})));
                if (!url) {setFocus(b,false);return;}
                localStorage.setItem('currentEpisodes',JSON.stringify([url]));
                window.location.href='player.html?'+new URLSearchParams({url,title:c.name,index:'0',position:'0',live:'1',returnUrl:'index.html'}).toString();
            };
            fragment.appendChild(b);
        });
        box.appendChild(fragment);
        if(channels.length>liveLimit){box.appendChild(chipBtn('显示更多频道',()=>{const previous=liveLimit;liveLimit+=32;renderLiveChannels();setFocus(box.children[previous]);}));}
        document.getElementById('liveStatus').textContent = channels.length ? '共 '+channels.length+' 个频道' : '暂无频道，请在局域网配置中添加有效的直播列表。';
    }
    async function renderLive(force=false) {
        const filters=document.getElementById('liveFilters');
        filters.textContent='';
        ['全部','央视','卫视','地方台','海外','其他'].forEach(g=>filters.appendChild(chipBtn(g,()=>{liveGroup=g;liveLimit=32;renderLive();setFocus([...filters.children].find(x=>x.textContent===g),false);},g===liveGroup?'on':'')));
        filters.appendChild(chipBtn('刷新',()=>{renderLive(true);setFocus([...filters.children].find(x=>x.textContent.includes('刷新')),false);},null,'check'));
        filters.querySelectorAll('.chip').forEach(el=>{el.setAttribute('role','button');el.setAttribute('aria-pressed',String(el.classList.contains('on')));});

        const rawSources=store.get('liveSources',[]);
        const sources=Array.isArray(rawSources)?[...new Map(rawSources.filter(s=>s&&s.enabled!==false&&typeof s.url==='string').map(s=>[s.url,s])).values()]: [];
        const signature=JSON.stringify(sources.map(s=>s.url));
        if(liveBusy&&!force&&liveActiveSignature===signature){if(liveCache)renderLiveChannels();return;}
        if(liveCache&&liveCache.length&&!force&&liveActiveSignature===signature&&Date.now()-liveUpdatedAt<900000){renderLiveChannels();return;}
        liveActiveSignature=signature;liveBusy=true;
        const generation=++liveGeneration;
        const storageKey='livePlaylistCacheV2';
        let saved={};try{saved=JSON.parse(localStorage.getItem(storageKey)||'{}')||{};}catch(e){}
        const perSource=new Map();
        for(const s of sources){const hit=saved[s.url];if(hit&&Array.isArray(hit.items)&&Date.now()-hit.time<604800000)perSource.set(s.url,hit.items);}
        let completed=0, publishTimer=null, publishedRevision=-1, revision=0;
        const failures=[];
        const emptyStatus=()=>!sources.length?'未启用直播源，请在设置中启用。':failures.length?'未加载频道：'+failures.join('；'):'直播源已连接，但没有可识别的频道。';
        const publish=()=>{
            clearTimeout(publishTimer);publishTimer=null;
            if(generation!==liveGeneration)return;
            if(publishedRevision===revision){
                if(state.view==='live'&&completed===sources.length)document.getElementById('liveStatus').textContent=liveCache.length?'共 '+liveCache.filter(c=>liveGroup==='全部'||c.category===liveGroup).length+' 个频道':emptyStatus();
                return;
            }
            publishedRevision=revision;
            const grouped=new Map();
            for(const list of perSource.values())for(const c of list){
                if(!c||typeof c.name!=='string'||typeof c.url!=='string')continue;
                const name=c.name.trim();if(!name||name.length>100||/广告专用|扫码观看|最新网址/.test(name))continue;
                const key=typeof c.id==='string'&&c.id?c.id.toLowerCase():name.toUpperCase().replace(/\s+/g,'')+'|'+(c.group||'');
                if(!grouped.has(key))grouped.set(key,{name,category:liveCategory(c),logo:c.logo||'',id:c.id||'',group:c.group||'',urls:[]});
                const group=grouped.get(key);if(!group.logo&&c.logo)group.logo=c.logo;if(!group.urls.includes(c.url))group.urls.push(c.url);
            }
            const focused=current&&current.closest&&current.closest('.live-channel');
            const old=focused&&liveCache&&liveCache[Number(focused.dataset.liveIndex)];
            liveCache=[...grouped.values()];
            if(state.view==='live'){
                renderLiveChannels();
                if(focused){const next=liveCache.findIndex(c=>c.name===old?.name&&c.id===old?.id&&c.group===old?.group);const target=[...document.querySelectorAll('#liveChannels .live-channel')].find(b=>Number(b.dataset.liveIndex)===next);setFocus(target||document.querySelector('#liveChannels .focusable')||document.querySelector('#liveFilters .focusable'),false);}
                if(completed<sources.length)document.getElementById('liveStatus').textContent=(liveCache.length?'已加载 '+liveCache.length+' 个频道':'正在读取直播列表')+' · '+completed+'/'+sources.length+' 个源';
            }
        };
        publish();
        const schedulePublish=()=>{if(!liveCache.length)publish();else if(publishTimer===null)publishTimer=setTimeout(publish,180);};
        // Each source publishes independently; a slow source cannot hold back successful sources.
        await boundedMap(sources,4,async s=>{
            if(generation!==liveGeneration)return;
            const hit=saved[s.url];
            if(!force&&hit&&Array.isArray(hit.items)&&Date.now()-hit.time<900000){completed++;schedulePublish();return;}
            let items=[];try{items=await readLivePlaylist(s.url);if(!items.length)failures.push((s.name||'直播源')+'：列表为空或格式不支持');}catch(e){failures.push((s.name||'直播源')+'：'+(e.name==='AbortError'?'连接超时':e.message||'连接失败'));}
            if(generation!==liveGeneration)return;
            if(items.length){perSource.set(s.url,items);saved[s.url]={time:Date.now(),items};revision++;}
            completed++;schedulePublish();
        });
        if(generation!==liveGeneration){clearTimeout(publishTimer);return;}
        publish();liveBusy=false;liveUpdatedAt=Date.now();
        if(state.view==='live'&&!liveCache.length)document.getElementById('liveStatus').textContent=emptyStatus();
        try{const active=Object.fromEntries(sources.filter(s=>saved[s.url]).map(s=>[s.url,saved[s.url]]));const serialized=JSON.stringify(active);if(serialized.length<1800000)localStorage.setItem(storageKey,serialized);}catch(e){}
        if(liveCache.length)enrichLiveLogos(liveCache,generation);
    }
    async function showMovieInfo(item) {
        const previous=current;
        const heading=esc(item.title||'影片信息');
        const html='<div class="movie-sheet-content"><h2>'+heading+'</h2><p class="movie-score">'+(item.rate?'豆瓣评分 '+esc(String(item.rate)):'评分暂无')+'</p><div id="movieExtra">正在查询影片资料…</div></div>';
        const result=optGate.open(html,[{text:'关闭',value:false},{text:'播放',value:true}]);
        getPromptOverlay().classList.add('movie-sheet');
        (async()=>{
            try{
                let source,film;
                for(const candidate of getSources()){
                    const list=applyYellowFilter(await searchByAPIAndKeyWord(candidate,item.title));
                    film=list.find(x=>String(x.vod_name).trim()===String(item.title).trim());
                    if(film){source=candidate;break;}
                    if(!document.getElementById('movieExtra'))return;
                }
                if(!film)throw Error('暂无更多资料');
                const custom=source.startsWith('custom_')?getCustomApiInfo(source.slice(7)):null;
                const params=new URLSearchParams({id:film.vod_id,source:custom?'custom':source});
                if(custom){params.set('customApi',custom.url);if(custom.detail)params.set('customDetail',custom.detail);}
                const res=await fetch('/api/detail?'+params.toString());const d=await res.json();const info=d.videoInfo||{};
                const target=document.getElementById('movieExtra');
                if(target && getPromptOverlay().classList.contains('movie-sheet'))target.innerHTML='<p>'+[info.year,info.area,info.type].filter(Boolean).map(x=>esc(String(x))).join(' · ')+'</p><p>导演：'+esc(String(info.director||film.vod_director||'暂无'))+'</p><p>演员：'+esc(String(info.actor||info.actors||film.vod_actor||'暂无'))+'</p><p>'+esc(String(info.desc||film.vod_content||'暂无剧情简介').replace(/<[^>]*>/g,''))+'</p>';
            }catch(e){const t=document.getElementById('movieExtra');if(t)t.textContent='暂无更多资料，可尝试其他点播源。';}
        })();
        const play=await result;
        getPromptOverlay().classList.remove('movie-sheet');
        if(play)openDetailByTitle(item.title,item.cover);else if(previous&&previous.isConnected)setFocus(previous,false);
    }

    function bindNav() {
        document.querySelectorAll('#navMenu .focusable').forEach(btn => {
            btn.onclick = () => goView(btn.dataset.nav);
        });
    }

    function boot() {
        requestAnimationFrame(()=>setTimeout(()=>loadHome(),32));
    }

    window.addEventListener('DOMContentLoaded', async () => {
        initDefaults();
        tickClock();
        setInterval(tickClock, 30000);
        bindNav();
        bindImportFile();
        const orderBtn = document.getElementById('btnEpOrder');
        if (orderBtn) orderBtn.onclick = toggleEpisodeOrder;
        const copyBtn = document.getElementById('btnCopyLinks');
        if (copyBtn) copyBtn.onclick = copyEpisodeLinks;
        setFocus(document.getElementById('heroPlay'), false);

        await maybeShowDisclaimer();

        // 首页豆瓣推荐用注入的密码哈希即可加载，直接展示（更像流媒体首屏）；
        // 真正需要鉴权的搜索 / 播放会在触发时按需弹出遥控器密码框。
        boot();
    });
})();
