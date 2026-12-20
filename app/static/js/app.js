// ==============================================================================
// Nginx Relay — panel frontend
// ==============================================================================

// Helper: Extract 2-letter country code from text or Unicode flag emoji
function getCountryCode(input) {
    if (!input) return null;
    input = input.trim();
    if (/^[a-zA-Z]{2}$/.test(input)) {
        return input.toLowerCase();
    }
    const chars = [...input];
    if (chars.length >= 2) {
        const c1 = chars[0].codePointAt(0);
        const c2 = chars[1].codePointAt(0);
        if (c1 >= 0x1F1E6 && c1 <= 0x1F1FF && c2 >= 0x1F1E6 && c2 <= 0x1F1FF) {
            const letter1 = String.fromCharCode(c1 - 0x1F1E6 + 65);
            const letter2 = String.fromCharCode(c2 - 0x1F1E6 + 65);
            return (letter1 + letter2).toLowerCase();
        }
    }
    return null;
}

// Helper: Render flag graphic (high-res SVG/PNG) or fallback to emoji
function renderFlagHtml(countryCodeOrEmoji, size = 'normal') {
    const code = getCountryCode(countryCodeOrEmoji || '');
    if (code) {
        const w = size === 'large' ? 24 : 22, h = size === 'large' ? 16 : 15;
        return `<img src="https://flagcdn.com/w80/${code}.png" srcset="https://flagcdn.com/w160/${code}.png 2x" width="${w}" height="${h}" alt="${code.toUpperCase()}" class="flag-img" onerror="this.replaceWith(document.createTextNode('${code.toUpperCase()}'))">`;
    }
    const label = escapeHtml((countryCodeOrEmoji || '').replace(/[^\p{L}\p{N}]/gu, '').slice(0, 3).toUpperCase());
    return label ? `<span class="mono t3" style="font-size:11px">${label}</span>` : '<span class="msi">public</span>';
}

// Helper: Format bytes to human readable string (KB, MB, GB, TB)
function formatBytes(bytes, decimals = 1) {
    if (!bytes || bytes <= 0) return '0 B';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

// Helper: Format rate (bytes per second) to speed
function formatSpeed(bytesPerSec) {
    if (!bytesPerSec || bytesPerSec <= 0) return '0 B/s';
    return formatBytes(bytesPerSec) + '/s';
}

// Toast notification helper
function showToast(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = 'toast-pill';
    toast.innerHTML = `<span class="led ${type === 'success' ? 'led-on' : 'led-off'}"></span><span>${escapeHtml(String(message).replace(/!+$/, ''))}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(8px)';
        setTimeout(() => toast.remove(), 200);
    }, 3500);
}

// Chart colors come from the active theme's CSS variables
function getThemeColors() {
    const cs = getComputedStyle(document.documentElement);
    const v = name => cs.getPropertyValue(name).trim();
    return {
        rx: v('--rx'), tx: v('--tx'), rxFill: v('--rx-fill'),
        gridLine: v('--hair'), text: v('--t3'),
        ok: v('--ok'), warn: v('--warn'), bad: v('--bad'),
        mono: v('--mono') || 'monospace',
    };
}

function drawSparkline(canvas, history) {
    drawSeriesChart(canvas, history, [
        { key: 'rx', color: getThemeColors().rx, fill: getThemeColors().rxFill },
        { key: 'tx', color: getThemeColors().tx },
    ], { floor: 1024, grid: false, lineWidth: 1.25 });
}

function drawDetailedChart(canvas, history) {
    const c = getThemeColors();
    drawSeriesChart(canvas, history, [
        { key: 'rx', color: c.rx, fill: c.rxFill },
        { key: 'tx', color: c.tx },
    ], { floor: 2048, fmt: formatSpeed, empty: 'Данные появятся после первых сессий' });
}

let isSubmitting = false;
let cachedNodes = [];
let activeDetailsNodeId = null;

// Render Summary Metrics in Upper Cards
function renderSummary(summary) {
    const totalElem = document.getElementById('statTotalNodes');
    const breakdownElem = document.getElementById('statNodeBreakdown');
    const onlineElem = document.getElementById('statOnlineNodes');
    const rxElem = document.getElementById('statTotalRx');
    const txElem = document.getElementById('statTotalTx');

    if (totalElem) totalElem.textContent = summary.total_nodes;
    if (breakdownElem) breakdownElem.textContent = `${summary.total_nodes - summary.disabled_nodes} активных, ${summary.disabled_nodes} отключено`;
    if (onlineElem) onlineElem.textContent = summary.online_nodes;
    if (rxElem) rxElem.textContent = formatSpeed(summary.total_rx_speed);
    if (txElem) txElem.textContent = formatSpeed(summary.total_tx_speed);
}

// Render Glass Node Cards with Vivid Statuses
function renderNodes(nodes) {
    cachedNodes = nodes || [];
    const container = document.getElementById('nodesContainer');
    const emptyState = document.getElementById('emptyState');

    if (!nodes || nodes.length === 0) {
        container.innerHTML = '';
        if (emptyState) emptyState.style.display = 'block';
        return;
    }

    if (emptyState) emptyState.style.display = 'none';

    container.innerHTML = nodes.map(node => {
        let statusClass = 'online', statusLabel = 'В сети';
        if (!node.enabled || node.status === 'disabled') { statusClass = 'disabled'; statusLabel = 'Отключена'; }
        else if (node.status === 'offline') { statusClass = 'offline'; statusLabel = 'Не отвечает'; }
        const ping = (node.ping_ms !== null && node.status === 'online') ? `${node.ping_ms} ms${node.ping_loss ? ` <span class="t3" style="font-size:11px" title="Неудачные проверки из последних 30">потери ${node.ping_loss}%</span>` : ''}` : '—';

        return `
        <div class="card node ${node.enabled ? '' : 'is-off'}" data-id="${node.id}">
            <div class="node-head">
                <div class="flex items-center gap-3 min-w-0">
                    <div class="flag-box">${renderFlagHtml(node.country_code)}</div>
                    <div class="min-w-0">
                        <div class="node-name truncate">${escapeHtml(node.name)}</div>
                    </div>
                </div>
                <span class="badge-status ${statusClass}" title="${escapeHtml(node.ping_error || '')}"><span class="led"></span>${statusLabel}</span>
            </div>
            <div class="route mono" title="${escapeHtml(node.domain)} → ${escapeHtml(node.upstream_host)}:${node.port}">
                <span class="t1">${escapeHtml(node.domain)}</span><i class="arrow"></i><span>${escapeHtml(node.upstream_host)}:${node.port}</span>
            </div>
            <div class="node-metrics">
                <div><div class="stat-label">Пинг</div><div class="v">${ping}</div></div>
                <div><div class="stat-label">Приём</div><div class="v rx">${formatSpeed(node.rx_speed)}</div></div>
                <div><div class="stat-label">Отдача</div><div class="v">${formatSpeed(node.tx_speed)}</div></div>
            </div>
            <div class="sparkline-box"><canvas class="sparkline-canvas" id="sparkline-${node.id}" data-id="${node.id}"></canvas></div>
            <div class="node-foot">
                <span class="node-total">${formatBytes(node.total_rx + node.total_tx)} всего</span>
                <div class="flex items-center gap-1">
                    <button class="btn btn-text btn-sm btn-toggle" data-id="${node.id}">${node.enabled ? 'Отключить' : 'Включить'}</button>
                    <button class="btn btn-icon btn-danger btn-delete" data-id="${node.id}" data-name="${escapeHtml(node.name)}" title="Удалить"><span class="msi">delete</span></button>
                    <button class="btn btn-tonal btn-sm btn-details" data-id="${node.id}">Подробнее</button>
                </div>
            </div>
        </div>`;
    }).join('');

    // Draw sparklines
    nodes.forEach(node => {
        const canvas = document.getElementById(`sparkline-${node.id}`);
        if (canvas) {
            drawSparkline(canvas, node.history);
        }
    });

    // If details modal is open for a node, refresh its live contents!
    if (activeDetailsNodeId) {
        const activeNode = cachedNodes.find(n => n.id === activeDetailsNodeId);
        if (activeNode) {
            updateDetailsModalContent(activeNode);
        }
    }

    // Refresh Lucide icons
    if (window.lucide) {
        lucide.createIcons();
    }
}

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/&/g, "&amp;")
              .replace(/</g, "&lt;")
              .replace(/>/g, "&gt;")
              .replace(/"/g, "&quot;")
              .replace(/'/g, "&#039;");
}

// Render Panel Domain Status in Header / Settings Dot
function renderPanelDomainHeader(panel) {
    const label = document.getElementById('headerPanelDomainLabel');
    const badge = document.getElementById('headerPanelDomainBadge');
    const dot = document.getElementById('headerSettingsDomainDot');

    if (panel && panel.enabled && panel.domain) {
        if (label) label.textContent = `${panel.domain}:${panel.port || 443}`;
        if (badge) {
            badge.textContent = `${panel.port || 443}`;
            badge.classList.remove('hidden');
        }
        if (dot) dot.classList.remove('hidden');
    } else {
        if (label) label.textContent = 'Домен панели';
        if (badge) badge.classList.add('hidden');
        if (dot) dot.classList.add('hidden');
    }
}

// Fetch status from API
async function fetchStatus() {
    try {
        fetchSystem();
        const resp = await fetch('/api/status', { signal: AbortSignal.timeout(15000) });
        if (resp.status === 401) {
            window.location.href = '/login';
            return;
        }
        if (!resp.ok) return;
        const data = await resp.json();
        renderSummary(data.summary);
        renderNodes(data.nodes);
        if (data.panel) {
            renderPanelDomainHeader(data.panel);
        }
        const portLabel = document.getElementById('headerListenPort');
        if (portLabel && data.listen_port) portLabel.textContent = `:${data.listen_port}`;
    } catch (err) {
        console.error("Status update error:", err);
    }
}

// ==============================================================================
// HOST RESOURCES (btop-style graphs)
// ==============================================================================
let lastSystemData = null;

async function fetchSystem() {
    try {
        const resp = await fetch('/api/system', { signal: AbortSignal.timeout(15000) });
        if (!resp.ok) return;
        lastSystemData = await resp.json();
        renderSystem(lastSystemData);
    } catch (err) {
        console.error('System stats error:', err);
    }
}

function formatUptime(sec) {
    const d = Math.floor(sec / 86400), h = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60);
    return (d ? `${d}д ` : '') + `${h}ч ${m}м`;
}

function usageColor(pct) {
    const c = getThemeColors();
    return pct < 60 ? c.rx : pct < 85 ? c.warn : c.bad;
}

// Generic time-series chart: series = [{key, color, fill}], opts = {max, floor, fmt, grid, empty, lineWidth}
function drawSeriesChart(canvas, history, series, opts = {}) {
    if (!canvas) return;
    // Hidden canvas (dialog still opening) has no size yet: draw on the next frame instead of stretching a 300px bitmap
    if (!canvas.offsetWidth) { requestAnimationFrame(() => { if (canvas.offsetWidth) drawSeriesChart(canvas, history, series, opts); }); return; }
    const ctx = canvas.getContext('2d');
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.width = (canvas.offsetWidth || 300) * ratio;
    const height = canvas.height = (canvas.offsetHeight || 110) * ratio;
    const colors = getThemeColors();
    ctx.clearRect(0, 0, width, height);
    if (!history || history.length < 2) {
        if (opts.empty) {
            ctx.fillStyle = colors.text;
            ctx.font = `${12 * ratio}px ${colors.mono}`;
            ctx.textAlign = 'center';
            ctx.fillText(opts.empty, width / 2, height / 2);
        }
        return;
    }

    let maxVal = opts.max;
    if (!maxVal) {
        maxVal = opts.floor || 1024;
        for (const pt of history) for (const s of series) maxVal = Math.max(maxVal, pt[s.key] || 0);
        maxVal *= 1.15;
    }
    const padTop = 8 * ratio, padBottom = 2 * ratio;
    const plotH = height - padTop - padBottom;
    const step = width / (history.length - 1);
    const yOf = v => height - padBottom - Math.min((v || 0) / maxVal, 1) * plotH;

    if (opts.grid !== false) {
        ctx.lineWidth = 1;
        ctx.strokeStyle = colors.gridLine;
        ctx.fillStyle = colors.text;
        ctx.font = `${11 * ratio}px ${colors.mono}`;
        ctx.textAlign = 'right';
        [0.25, 0.5, 0.75].forEach(lvl => {
            const y = Math.round(yOf(maxVal * lvl)) + 0.5;
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
            if (opts.fmt && lvl !== 0.25) ctx.fillText(opts.fmt(maxVal * lvl), width - 8 * ratio, y - 4 * ratio);
        });
    }

    // Smooth path through midpoints
    const trace = key => {
        ctx.beginPath();
        let px = 0, py = yOf(history[0][key]);
        ctx.moveTo(px, py);
        for (let i = 1; i < history.length; i++) {
            const x = i * step, y = yOf(history[i][key]);
            ctx.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
            px = x; py = y;
        }
        ctx.lineTo(px, py);
    };

    // Fills first, so lines stay on top
    series.filter(s => s.fill).forEach(s => {
        trace(s.key);
        ctx.lineTo(width, height); ctx.lineTo(0, height); ctx.closePath();
        const g = ctx.createLinearGradient(0, padTop, 0, height);
        g.addColorStop(0, s.fill);
        g.addColorStop(1, 'transparent');
        ctx.fillStyle = g;
        ctx.fill();
    });
    [...series].reverse().forEach(s => {
        trace(s.key);
        ctx.strokeStyle = s.color;
        ctx.lineWidth = (opts.lineWidth || 1.5) * ratio;
        ctx.lineJoin = 'round';
        ctx.stroke();
    });
}

function barHtml(label, pct, right) {
    return `<div>
        <div class="bar-row-head"><span>${label}</span><span>${right}</span></div>
        <div class="sys-bar"><span style="transform:scaleX(${Math.min(pct, 100) / 100});background:${usageColor(pct)}"></span></div>
    </div>`;
}

function renderSystem(data) {
    const { info, current: c, history } = data;
    if (!c || c.cpu === undefined) return;
    const colors = getThemeColors();
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };

    set('sysHostname', `${info.hostname} · Linux ${info.kernel}`);
    const infoLine = document.getElementById('sysInfoLine');
    if (infoLine) {
        infoLine.innerHTML = [
            `${escapeHtml(info.cpu_model)} (${info.cpu_cores}C/${info.cpu_threads}T)`,
            `работает ${formatUptime(c.uptime)}`,
            `load ${c.load.join(' ')}`,
            `${c.processes} процессов`,
            `${c.tcp_established} TCP-соединений`,
            c.temp !== null ? `${c.temp} °C` : null,
        ].filter(Boolean).map(x => `<span>${x}</span>`).join('');
    }

    const pct = v => `${Math.round(v)}%`;
    set('sysCpuLegend', `${c.cpu}%`);
    set('sysCpuSub', `load avg ${c.load.join(' / ')}`);
    drawSeriesChart(document.getElementById('sysCpuCanvas'), history,
        [{ key: 'cpu', color: colors.rx, fill: colors.rxFill }], { max: 100, grid: false });

    set('sysMemLegend', `${c.mem_percent}%`);
    set('sysMemSub', `${formatBytes(c.mem_used)} из ${formatBytes(c.mem_total)}, кеш ${formatBytes(c.mem_cached)}`);
    drawSeriesChart(document.getElementById('sysMemCanvas'), history,
        [{ key: 'mem', color: colors.rx, fill: colors.rxFill }, { key: 'swap', color: colors.tx }], { max: 100, grid: false });

    set('sysNetRx', formatSpeed(c.net_rx));
    set('sysNetTx', formatSpeed(c.net_tx));
    const netPeak = Math.max(0, ...history.map(p => Math.max(p.net_rx, p.net_tx)));
    set('sysNetSub', `пик за ${Math.max(1, Math.round(history.length * 2 / 60))} мин — ${formatSpeed(netPeak)}`);
    drawSeriesChart(document.getElementById('sysNetCanvas'), history,
        [{ key: 'net_rx', color: colors.rx, fill: colors.rxFill }, { key: 'net_tx', color: colors.tx }], { fmt: formatSpeed });

    set('sysDiskLegend', `чтение ${formatSpeed(c.disk_r)} · запись ${formatSpeed(c.disk_w)}`);
    set('sysDiskSub', `занято ${formatBytes(c.disk_used)} из ${formatBytes(c.disk_total)}`);
    drawSeriesChart(document.getElementById('sysDiskCanvas'), history,
        [{ key: 'disk_r', color: colors.rx, fill: colors.rxFill }, { key: 'disk_w', color: colors.tx }], { grid: false });

    const cores = document.getElementById('sysCoreBars');
    if (cores) cores.innerHTML = c.per_cpu.map((v, i) => barHtml(`${i}`, v, `${Math.round(v)}%`)).join('');

    const storage = document.getElementById('sysStorageBars');
    if (storage) storage.innerHTML = [
        barHtml('RAM', c.mem_percent, `${formatBytes(c.mem_used)} / ${formatBytes(c.mem_total)}`),
        c.swap_total ? barHtml('Swap', c.swap_percent, `${formatBytes(c.swap_used)} / ${formatBytes(c.swap_total)}`) : '',
        barHtml('Диск', c.disk_percent, `${formatBytes(c.disk_used)} / ${formatBytes(c.disk_total)}`),
    ].join('');

    const procBody = document.getElementById('sysProcBody');
    if (procBody) procBody.innerHTML = c.top_processes.map(p => `
        <tr>
            <td>${p.pid}</td>
            <td class="t1" style="max-width:10rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(p.name)}</td>
            <td class="r">${p.threads}</td>
            <td class="r">${p.cpu.toFixed(1)}%</td>
            <td class="r">${formatBytes(p.mem)}</td>
        </tr>`).join('');
}

window.addEventListener('resize', () => { if (lastSystemData) renderSystem(lastSystemData); });

// Update modal preview url for panel domain
function updatePanelPreviewUrl() {
    const domainInput = document.getElementById('panelDomainInput');
    const portInput = document.getElementById('panelPortInput');
    const previewLink = document.getElementById('panelPreviewLink');
    const previewText = document.getElementById('panelPreviewUrl');
    if (!previewText) return;

    const dom = (domainInput && domainInput.value.trim()) ? domainInput.value.trim() : 'panel.yourdomain.com';
    const port = (portInput && portInput.value) ? portInput.value.trim() : '443';
    const url = `https://${dom}:${port}`;

    previewText.textContent = url;
    if (previewLink) {
        previewLink.href = url;
    }
}

// Update modal flag preview box
function updateModalFlagPreview() {
    const input = document.getElementById('nodeCountry');
    const previewBox = document.getElementById('flagPreviewBox');
    if (input && previewBox) {
        previewBox.innerHTML = renderFlagHtml(input.value || 'NL');
    }
}

function updateEditFlagPreview() {
    const input = document.getElementById('editNodeCountry');
    const previewBox = document.getElementById('editFlagPreviewBox');
    if (input && previewBox) {
        previewBox.innerHTML = renderFlagHtml(input.value || 'NL');
    }
}

// Update Details Modal UI with Node Data
function updateDetailsModalContent(node) {
    if (!node) return;

    // Header identity
    const flagBox = document.getElementById('detailsFlagBox');
    if (flagBox) flagBox.innerHTML = renderFlagHtml(node.country_code, 'large');

    const titleElem = document.getElementById('detailsNodeTitle');
    if (titleElem) titleElem.textContent = node.name;

    const domainText = document.getElementById('detailsDomainText');
    if (domainText) domainText.textContent = node.domain;

    const upstreamText = document.getElementById('detailsUpstreamText');
    if (upstreamText) upstreamText.textContent = `${node.upstream_host}:${node.port}`;

    const pingText = document.getElementById('detailsPingText');
    if (pingText) {
        if (node.status === 'online' && node.ping_ms !== null) {
            pingText.textContent = `${node.ping_ms} ms${node.ping_loss ? ` · потери ${node.ping_loss}%` : ''}`;
            pingText.className = 't1';
        } else {
            pingText.textContent = node.status === 'disabled' ? 'отключена' : (node.ping_error || 'не отвечает');
            pingText.className = 't3';
        }
    }

    const badge = document.getElementById('detailsStatusBadge');
    const badgeText = document.getElementById('detailsStatusText');
    if (badge && badgeText) {
        let badgeClass = 'online';
        let label = 'В сети';
        if (!node.enabled || node.status === 'disabled') {
            badgeClass = 'disabled';
            label = 'Отключена';
        } else if (node.status === 'offline') {
            badgeClass = 'offline';
            label = 'Не отвечает';
        }
        badge.className = `badge-status ${badgeClass}`;
        badgeText.textContent = label;
    }

    // 6 quick cards
    const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
    };

    setVal('detTotalSessions', node.total_sessions || 0);
    setVal('detAvgSession', (node.avg_session_seconds || 0) + 's');
    setVal('detPeakRx', formatSpeed(node.peak_rx || 0));
    setVal('detPeakTx', formatSpeed(node.peak_tx || 0));
    setVal('detTotalRx', formatBytes(node.total_rx || 0));
    setVal('detTotalTx', formatBytes(node.total_tx || 0));
    setVal('detCurrentRx', formatSpeed(node.rx_speed || 0));
    setVal('detCurrentTx', formatSpeed(node.tx_speed || 0));

    const ms = v => v === null || v === undefined ? '—' : `${v}`;
    setVal('detUptime', node.uptime_pct === null || node.uptime_pct === undefined ? '—' : `${node.uptime_pct}%`);
    setVal('detPingStats', node.ping_avg === null || node.ping_avg === undefined ? '—' : `${ms(node.ping_min)} / ${ms(node.ping_avg)} / ${ms(node.ping_max)} ms`);
    setVal('detUniqueClients', node.unique_clients || 0);
    setVal('detErrors', `${node.error_sessions || 0}` + (node.total_sessions ? ` (${(100 * (node.error_sessions || 0) / node.total_sessions).toFixed(1)}%)` : ''));
    setVal('detTotalTraffic', formatBytes((node.total_rx || 0) + (node.total_tx || 0)));
    setVal('detLastSession', node.last_session_at ? new Date(node.last_session_at * 1000).toLocaleTimeString() : '—');
    const topBox = document.getElementById('detTopClients');
    if (topBox) {
        const top = node.top_clients || [];
        const maxB = Math.max(1, ...top.map(t => t.bytes));
        topBox.innerHTML = top.length ? top.map(t => `
            <div>
                <div class="bar-row-head"><span class="t1">${escapeHtml(t.ip)}</span><span>${formatBytes(t.bytes)} · ${t.sessions} сес.</span></div>
                <div class="sys-bar"><span style="transform:scaleX(${t.bytes / maxB});background:var(--rx)"></span></div>
            </div>`).join('') : '<div class="t3">Пока пусто</div>';
    }

    // Large detailed chart
    const detailedCanvas = document.getElementById('detailedChartCanvas');
    if (detailedCanvas) {
        drawDetailedChart(detailedCanvas, node.history);
    }

    // Recent sessions table
    const tbody = document.getElementById('detRecentSessionsBody');
    if (tbody) {
        if (!node.recent_sessions || node.recent_sessions.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="t3" style="text-align:center;padding:24px 0">Сессий пока не было</td></tr>';
        } else {
            tbody.innerHTML = node.recent_sessions.map(s => `
                <tr>
                    <td>${escapeHtml(s.time)}</td>
                    <td class="t1">${escapeHtml(s.client_ip)}</td>
                    <td style="color:${s.status === '200' ? 'var(--t2)' : 'var(--bad)'}">${escapeHtml(s.status)}</td>
                    <td class="r">${formatBytes(s.bytes_sent)}</td>
                    <td class="r">${formatBytes(s.bytes_received)}</td>
                    <td class="r">${escapeHtml(s.duration)}</td>
                </tr>
            `).join('');
        }
    }

    // Pre-fill edit form if node changed
    const editIdInput = document.getElementById('editNodeId');
    if (editIdInput && editIdInput.value != String(node.id)) {
        editIdInput.value = node.id;
        const nameInp = document.getElementById('editNodeName');
        if (nameInp) nameInp.value = node.name;
        const domInp = document.getElementById('editNodeDomain');
        if (domInp) domInp.value = node.domain;
        const upInp = document.getElementById('editNodeUpstream');
        if (upInp) upInp.value = node.upstream_host || '';
        const portInp = document.getElementById('editNodePort');
        if (portInp) portInp.value = node.port;
        const countryInp = document.getElementById('editNodeCountry');
        if (countryInp) countryInp.value = node.country_code;
        updateEditFlagPreview();
    }
}

// Switch Tab in Details Modal
function switchDetailsTab(tabName) {
    const tabAnalyticsBtn = document.getElementById('tabAnalyticsBtn');
    const tabSettingsBtn = document.getElementById('tabSettingsBtn');
    const tabAnalyticsPane = document.getElementById('tabAnalyticsPane');
    const tabSettingsPane = document.getElementById('tabSettingsPane');

    if (tabName === 'analytics') {
        if (tabAnalyticsBtn) tabAnalyticsBtn.classList.add('active');
        if (tabSettingsBtn) tabSettingsBtn.classList.remove('active');
        if (tabAnalyticsPane) {
            tabAnalyticsPane.classList.remove('hidden');
            tabAnalyticsPane.classList.add('active');
        }
        if (tabSettingsPane) {
            tabSettingsPane.classList.add('hidden');
            tabSettingsPane.classList.remove('active');
        }

        // Redraw canvas when returning to analytics tab
        if (activeDetailsNodeId) {
            const node = cachedNodes.find(n => n.id === activeDetailsNodeId);
            if (node) {
                const canvas = document.getElementById('detailedChartCanvas');
                if (canvas) drawDetailedChart(canvas, node.history);
            }
        }
    } else {
        if (tabSettingsBtn) tabSettingsBtn.classList.add('active');
        if (tabAnalyticsBtn) tabAnalyticsBtn.classList.remove('active');
        if (tabSettingsPane) {
            tabSettingsPane.classList.remove('hidden');
            tabSettingsPane.classList.add('active');
        }
        if (tabAnalyticsPane) {
            tabAnalyticsPane.classList.add('hidden');
            tabAnalyticsPane.classList.remove('active');
        }
    }

    if (window.lucide) {
        lucide.createIcons();
    }
}

// Open Details Modal for a given node ID
function openDetailsModal(nodeId) {
    const node = cachedNodes.find(n => n.id === nodeId);
    if (!node) return;

    activeDetailsNodeId = nodeId;
    const modal = document.getElementById('nodeDetailsModal');
    
    // Reset to Analytics tab by default
    switchDetailsTab('analytics');
    updateDetailsModalContent(node);

    if (modal) modal.classList.add('active');
}

function closeDetailsModal() {
    activeDetailsNodeId = null;
    const modal = document.getElementById('nodeDetailsModal');
    if (modal) modal.classList.remove('active');
}

let pollTimer = null;
let currentPollInterval = 30000; // Default 30s

function setPollInterval(ms, updateStorage = true) {
    currentPollInterval = parseInt(ms) || 30000;
    if (pollTimer) {
        clearInterval(pollTimer);
    }
    pollTimer = setInterval(fetchStatus, currentPollInterval);

    // Update active state on round buttons
    document.querySelectorAll('.poll-interval-btn').forEach(btn => {
        const btnMs = parseInt(btn.dataset.interval);
        if (btnMs === currentPollInterval) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });

    if (updateStorage) {
        try {
            localStorage.setItem('relay_poll_interval', String(currentPollInterval));
        } catch (e) {}
    }
}

// ==============================================================================
// THEME CONTROLLER & SWITCHER
// ==============================================================================

function setTheme(themeName, updateStorage = true) {
    const validThemes = [...document.querySelectorAll('.theme-card')].map(c => c.dataset.themeVal);
    if (themeName === 'red-blue') themeName = 'google-dark';
    const selected = validThemes.includes(themeName) ? themeName : 'dark';
    
    document.documentElement.setAttribute('data-theme', selected);

    // Update active class on theme cards in settings modal
    document.querySelectorAll('.theme-card').forEach(card => {
        if (card.dataset.themeVal === selected) {
            card.classList.add('active');
        } else {
            card.classList.remove('active');
        }
    });

    // Re-render sparklines on all visible node cards
    document.querySelectorAll('.sparkline-canvas').forEach(canvas => {
        const nodeId = parseInt(canvas.dataset.id);
        const node = cachedNodes.find(n => n.id === nodeId);
        if (node && node.history) {
            drawSparkline(canvas, node.history);
        }
    });

    // Re-render detailed chart if node details modal is currently open
    if (activeDetailsNodeId) {
        const node = cachedNodes.find(n => n.id === activeDetailsNodeId);
        if (node && node.history) {
            const canvas = document.getElementById('detailedChartCanvas');
            if (canvas) drawDetailedChart(canvas, node.history);
        }
    }

    if (updateStorage) {
        try {
            localStorage.setItem('relay_theme', selected);
        } catch (e) {}
    }
    if (typeof lastSystemData !== 'undefined' && lastSystemData) renderSystem(lastSystemData);
}

// ==============================================================================
// UNIFIED SETTINGS MODAL (Theme, Panel Domain 443, Nginx Config)
// ==============================================================================

async function loadNginxConfigPreview() {
    const codeElem = document.getElementById('configCodeContent');
    if (!codeElem) return;
    codeElem.textContent = 'Загрузка конфигурации Nginx…';
    try {
        const resp = await fetch('/api/config/preview');
        const data = await resp.json();
        codeElem.textContent = data.config || '# Конфигурация пуста';
    } catch (e) {
        codeElem.textContent = 'Ошибка при чтении /etc/nginx/nginx.conf';
    }
}

async function loadPanelDomainSettings() {
    try {
        let resp = await fetch('/api/settings/panel-domain');
        if (resp.status === 404) {
            resp = await fetch('/api/panel-domain');
        }
        if (resp.ok) {
            const data = await resp.json();
            const enabledCheckbox = document.getElementById('panelDomainEnabled');
            const domainInput = document.getElementById('panelDomainInput');
            const portInput = document.getElementById('panelPortInput');
            const customCertInput = document.getElementById('customCertInput');
            const customKeyInput = document.getElementById('customKeyInput');
            const certTypeLetsEncrypt = document.getElementById('certTypeLetsEncrypt');
            const certTypeSelf = document.getElementById('certTypeSelf');
            const certTypeCustom = document.getElementById('certTypeCustom');
            const customCertContainer = document.getElementById('customCertContainer');

            if (enabledCheckbox) enabledCheckbox.checked = !!data.enabled;
            if (domainInput) domainInput.value = data.domain || '';
            if (portInput) portInput.value = data.port || 443;
            if (customCertInput) customCertInput.value = data.custom_cert || '';
            if (customKeyInput) customKeyInput.value = data.custom_key || '';

            if (data.cert_type === 'custom') {
                if (certTypeCustom) certTypeCustom.checked = true;
                if (customCertContainer) customCertContainer.classList.remove('hidden');
            } else if (data.cert_type === 'self_signed') {
                if (certTypeSelf) certTypeSelf.checked = true;
                if (customCertContainer) customCertContainer.classList.add('hidden');
            } else {
                // Default / letsencrypt
                if (certTypeLetsEncrypt) certTypeLetsEncrypt.checked = true;
                if (customCertContainer) customCertContainer.classList.add('hidden');
            }

            updatePanelPreviewUrl();

            const dot = document.getElementById('headerSettingsDomainDot');
            if (dot) {
                if (data.enabled && data.domain) dot.classList.remove('hidden');
                else dot.classList.add('hidden');
            }
        }
    } catch (e) {
        console.error("Error loading panel settings:", e);
    }
}

// Stream (nginx) settings
const STREAM_FIELDS = {
    listen_port: 'streamListenPort', worker_connections: 'streamWorkerConnections', limit_conn: 'streamLimitConn',
    proxy_connect_timeout: 'streamConnectTimeout', proxy_timeout: 'streamProxyTimeout', preread_timeout: 'streamPrereadTimeout',
    default_action: 'streamDefaultAction', default_upstream: 'streamDefaultUpstream',
    proxy_protocol: 'streamProxyProtocol', so_keepalive: 'streamSoKeepalive', tcp_nodelay: 'streamTcpNodelay',
    reuseport: 'streamReuseport', access_log: 'streamAccessLog',
};

function syncDefaultUpstreamField() {
    const action = document.getElementById('streamDefaultAction');
    const up = document.getElementById('streamDefaultUpstream');
    if (action && up) up.disabled = action.value !== 'upstream';
}

async function loadStreamSettings() {
    try {
        const resp = await fetch('/api/settings/stream');
        if (!resp.ok) return;
        const data = await resp.json();
        for (const [key, id] of Object.entries(STREAM_FIELDS)) {
            const el = document.getElementById(id);
            if (!el) continue;
            if (el.type === 'checkbox') el.checked = !!data[key];
            else el.value = data[key] ?? '';
        }
        syncDefaultUpstreamField();
    } catch (e) {
        console.error('Stream settings load error:', e);
    }
}

async function saveStreamSettings(event) {
    event.preventDefault();
    const payload = {};
    for (const [key, id] of Object.entries(STREAM_FIELDS)) {
        const el = document.getElementById(id);
        if (!el) continue;
        payload[key] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? parseInt(el.value, 10) : el.value.trim();
    }
    const btn = document.getElementById('btnSaveStreamSettings');
    if (btn) btn.disabled = true;
    try {
        const resp = await fetch('/api/settings/stream', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
        });
        const data = await resp.json();
        if (!resp.ok) {
            const detail = Array.isArray(data.detail) ? data.detail.map(d => d.msg).join(', ') : data.detail;
            showToast(detail || 'Не удалось применить', 'error');
            return;
        }
        showToast(data.message, 'success');
        const portLabel = document.getElementById('headerListenPort');
        if (portLabel) portLabel.textContent = `:${payload.listen_port}`;
    } catch (e) {
        showToast('Сеть недоступна', 'error');
    } finally {
        if (btn) btn.disabled = false;
    }
}

// Telegram channel log: alerts and the daily report
const TG_LOG_FIELDS = {
    log_chat_id: 'tgLogChatInput', report_time: 'tgReportTimeInput', timezone: 'tgTimezoneInput',
    notify_nodes: 'tgNotifyNodesInput', notify_panel: 'tgNotifyPanelInput', daily_report: 'tgDailyReportInput',
};

async function loadTgLogSettings() {
    try {
        const resp = await fetch('/api/settings/telegram/log');
        if (!resp.ok) return;
        const data = await resp.json();
        for (const [key, id] of Object.entries(TG_LOG_FIELDS)) {
            const el = document.getElementById(id);
            if (!el) continue;
            if (el.type === 'checkbox') el.checked = !!data[key];
            else el.value = data[key] ?? '';
        }
    } catch (e) {
        console.error('Telegram log settings load error:', e);
    }
}

async function postWithToast(url, payload, btn) {
    if (btn) btn.disabled = true;
    try {
        const resp = await fetch(url, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload || {}),
        });
        const data = await resp.json();
        if (!resp.ok) {
            const detail = Array.isArray(data.detail) ? data.detail.map(d => d.msg).join(', ') : data.detail;
            showToast(detail || 'Ошибка', 'error');
            return false;
        }
        showToast(data.message, 'success');
        return true;
    } catch (e) {
        showToast('Сеть недоступна', 'error');
        return false;
    } finally {
        if (btn) btn.disabled = false;
    }
}

function saveTgLogSettings(event) {
    event.preventDefault();
    const payload = {};
    for (const [key, id] of Object.entries(TG_LOG_FIELDS)) {
        const el = document.getElementById(id);
        if (el) payload[key] = el.type === 'checkbox' ? el.checked : el.value.trim();
    }
    postWithToast('/api/settings/telegram/log', payload, document.getElementById('btnSaveTgLog'));
}

const BK_FIELDS = { enabled: 'bkAutoInput', time: 'bkTimeInput', interval_h: 'bkIntervalInput', keep: 'bkKeepInput', timezone: 'bkTimezoneInput' };

function renderBackupSchedule(data) {
    for (const [key, id] of Object.entries(BK_FIELDS)) {
        const el = document.getElementById(id);
        if (!el) continue;
        if (el.type === 'checkbox') el.checked = !!data[key];
        else el.value = data[key] ?? '';
    }
    const status = document.getElementById('bkScheduleStatus');
    if (status) {
        const last = data.last_run ? `последний ${data.last_run}` : 'ещё не было';
        status.textContent = data.enabled ? `Следующий ${data.next_run} · ${last}` : `Выключено · ${last}`;
    }
}

async function loadBackupSchedule() {
    try {
        const resp = await fetch('/api/backups/schedule');
        if (resp.ok) renderBackupSchedule(await resp.json());
    } catch (e) {
        console.error('Backup schedule load error:', e);
    }
}

async function saveBackupSchedule(event) {
    event.preventDefault();
    const payload = {};
    for (const [key, id] of Object.entries(BK_FIELDS)) {
        const el = document.getElementById(id);
        if (!el) continue;
        if (el.type === 'checkbox') payload[key] = el.checked;
        else if (key === 'interval_h' || key === 'keep') payload[key] = parseInt(el.value, 10) || 0;
        else payload[key] = el.value.trim();
    }
    if (await postWithToast('/api/backups/schedule', payload, document.getElementById('btnSaveBackupSchedule'))) {
        loadBackupSchedule();
    }
}

// ==============================================================================
// UNINSTALL
// ==============================================================================

function unState(state, title, sub, html = '') {
    const orb = document.getElementById('unOrb');
    orb.dataset.state = state;
    orb.innerHTML = `<span class="msi">${{ running: 'delete_forever', done: 'check', warn: 'terminal', error: 'priority_high' }[state]}</span>`;
    document.getElementById('unTitle').textContent = title;
    document.getElementById('unSub').textContent = sub;
    document.getElementById('unResult').innerHTML = html;
}

function bindUninstall() {
    const modal = document.getElementById('uninstallModal');
    if (!modal) return;
    const form = document.getElementById('uninstallForm');
    const body = document.getElementById('unBody');
    const foot = document.getElementById('unFoot');
    document.getElementById('btnOpenUninstall').addEventListener('click', () => {
        form.reset();
        document.getElementById('btnUninstall').hidden = false;
        foot.querySelector('[data-un="hide"]').textContent = 'Отмена';
        body.hidden = false;
        foot.hidden = false;
        unState('error', 'Удалить панель полностью?', 'Это нельзя отменить');
        modal.classList.add('active');
    });
    modal.addEventListener('click', (e) => {
        if (e.target.closest('[data-un="hide"]')) modal.classList.remove('active');
    });
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const password = document.getElementById('unPassword').value;
        const sendBackup = document.getElementById('unSendBackup').checked;
        body.hidden = true;
        foot.hidden = true;
        unState('running', 'Удаляем', sendBackup ? 'Бекап в Telegram, затем удаление' : 'Останавливаем панель');
        let data;
        try {
            const resp = await fetch('/api/uninstall', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ password, send_backup: sendBackup }),
            });
            data = await resp.json();
            if (!resp.ok) {
                body.hidden = false;
                foot.hidden = false;
                unState('error', 'Не удалено', data.detail || 'Ошибка');
                return;
            }
        } catch (err) {
            data = { ok: true };  // the server stopped the panel mid-request: that is the success path
        }
        if (data.ok) {
            unState('done', 'Nginx Relay удалён', 'Панель больше не отвечает, страницу можно закрыть',
                `<div class="mig-result"><div class="hint">Docker и правила фаервола остались на сервере. Если ноды нужны снова: поставьте панель заново и восстановите бекап${sendBackup ? ' из Telegram' : ''}.</div></div>`);
        } else {
            unState('warn', 'Удалите командой на сервере', 'Хук удаления ещё не установлен',
                `<div class="mig-result warn"><div class="hint">Панель поставлена старым install.sh, и удалить себя изнутри контейнера не может. Выполните на сервере от root:</div>
                <pre class="code" style="margin-top:8px"><code>${escapeHtml(data.command)}</code></pre>
                <div class="hint" style="margin-top:6px">Если ставили не в /opt/nginxRelayer, замените путь на свою папку.</div></div>`);
            foot.hidden = false;
            foot.querySelector('[data-un="hide"]').textContent = 'Закрыть';
            document.getElementById('btnUninstall').hidden = true;
        }
    });
}

// ==============================================================================
// RELAY CHECK
// ==============================================================================

const RC_PROBE = { ok: 'отвечает', fail: 'TLS не прошёл', refused: 'порт закрыт', timeout: 'нет ответа', unreachable: 'недоступна', dns: 'не резолвится', skip: '—' };

function relayCheckRows(nodes) {
    return nodes.map((n, i) => `
        <li class="mig-step" data-state="running" data-id="${n.id}" style="animation-delay:${i * 50}ms">
            <span class="mig-dot"></span>
            <div class="mig-body"><div class="mig-step-title">${escapeHtml(n.name)} <span class="mono t3" style="font-size:11px;font-weight:400">${escapeHtml(n.domain)}</span></div>
            <div class="mig-detail">проверяем</div></div>
        </li>`).join('');
}

async function runRelayCheck() {
    const orb = document.getElementById('rcOrb');
    const list = document.getElementById('rcList');
    const nginx = document.getElementById('rcNginx');
    const btn = document.getElementById('btnRelayRecheck');
    const enabled = (cachedNodes || []).filter(n => n.enabled);
    orb.dataset.state = 'running';
    orb.innerHTML = '<span class="msi">network_check</span>';
    document.getElementById('rcTitle').textContent = 'Проверяем ноды';
    document.getElementById('rcSub').textContent = 'Ответ ноды напрямую и через релей';
    nginx.innerHTML = '';
    list.innerHTML = relayCheckRows(enabled);
    btn.disabled = true;
    try {
        const resp = await fetch('/api/relay/check', { method: 'POST' });
        if (!resp.ok) throw new Error();
        const data = await resp.json();
        if (!data.relay_listening || data.nginx.ok === false || (data.nginx.skipped || []).length) {
            const msg = !data.relay_listening
                ? `nginx не слушает порт ${data.listen_port}, ретрансляция не работает совсем.${data.nginx.message ? ' Последняя попытка применить конфиг: ' + escapeHtml(data.nginx.message) : ''}`
                : escapeHtml(data.nginx.message);
            nginx.innerHTML = `<div class="mig-result ${data.relay_listening ? 'warn' : 'error'}"><div class="t1">${data.relay_listening ? 'nginx: есть замечания' : 'Релей не принимает соединения'}</div><div class="hint" style="margin-top:4px">${msg}</div></div>`;
        }
        list.innerHTML = relayCheckRows(data.nodes);
        data.nodes.forEach((n, i) => setTimeout(() => {
            const li = list.querySelector(`[data-id="${n.id}"]`);
            if (!li) return;
            li.dataset.state = n.state === 'ok' ? 'done' : n.state;
            li.querySelector('.mig-dot').innerHTML = `<span class="msi">${n.state === 'ok' ? 'check' : n.state === 'warn' ? 'priority_high' : 'close'}</span>`;
            li.querySelector('.mig-detail').innerHTML = `${escapeHtml(n.text)}<br><span class="t3">${escapeHtml(n.upstream)} · напрямую: ${RC_PROBE[n.direct] || n.direct} · через релей: ${RC_PROBE[n.relay] || n.relay}</span>`;
        }, 250 + i * 180));
        setTimeout(() => {
            const bad = data.total - data.ok;
            const look = !data.relay_listening || data.nodes.some(n => n.state === 'error') ? 'error' : bad ? 'warn' : 'done';
            orb.dataset.state = look;
            orb.innerHTML = `<span class="msi">${look === 'done' ? 'check' : look === 'warn' ? 'priority_high' : 'close'}</span>`;
            document.getElementById('rcTitle').textContent = data.total === 0 ? 'Нет включённых нод'
                : bad ? `Работают ${data.ok} из ${data.total}` : 'Все ноды работают через релей';
            document.getElementById('rcSub').textContent = `сервер ${data.server_ip || '—'} · порт ${data.listen_port}`;
        }, 250 + data.nodes.length * 180);
    } catch (e) {
        orb.dataset.state = 'error';
        orb.innerHTML = '<span class="msi">close</span>';
        document.getElementById('rcTitle').textContent = 'Проверка не удалась';
        list.innerHTML = '';
    } finally {
        btn.disabled = false;
    }
}

function bindRelayCheck() {
    const modal = document.getElementById('relayCheckModal');
    if (!modal) return;
    document.getElementById('btnRelayCheck').addEventListener('click', () => {
        modal.classList.add('active');
        runRelayCheck();
    });
    document.getElementById('btnRelayRecheck').addEventListener('click', runRelayCheck);
    modal.addEventListener('click', (e) => {
        if (e.target.closest('[data-rc="hide"]')) modal.classList.remove('active');
    });
}

// ==============================================================================
// MIGRATION TO A NEW SERVER
// ==============================================================================

let migPoll = null;
let migAuth = 'password';
let migLastId = null;
const MIG_ICONS = { running: 'rocket_launch', done: 'check', warn: 'wifi_off', error: 'priority_high', cancelled: 'close' };
const PORT_TEXT = { open: 'открыт', refused: 'ничего не слушает', filtered: 'закрыт снаружи' };
const MIG_TITLES = { done: 'Панель перенесена', warn: 'Перенесено, но есть проблемы', error: 'Перенос остановлен', cancelled: 'Перенос отменён' };
const fmtElapsed = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function migShow(progress) {
    document.getElementById('migrateForm').hidden = progress;
    document.getElementById('migrateProgress').hidden = !progress;
}

function migSetAuth(kind) {
    migAuth = kind;
    document.querySelectorAll('#migAuthSeg [data-auth]').forEach(b => b.classList.toggle('active', b.dataset.auth === kind));
    document.getElementById('migPasswordBox').hidden = kind !== 'password';
    document.getElementById('migKeyBox').hidden = kind !== 'key';
}

function renderMigrationCta(job) {
    const cta = document.getElementById('migrateCta');
    const status = document.getElementById('migrateCtaStatus');
    if (!cta || !status) return;
    const running = job && job.state === 'running';
    cta.classList.toggle('is-running', running);
    if (running) {
        const i = job.steps.findIndex(s => s.state === 'running');
        status.textContent = `Идёт перенос на ${job.host} · шаг ${i + 1} из ${job.steps.length}`;
    } else if (job && job.state === 'done') {
        status.textContent = job.result.ports_ok === false
            ? `Перенесено на ${job.host}, но часть портов закрыта снаружи`
            : `Перенесено на ${job.host} · ${job.result.url}`;
    } else {
        status.textContent = 'Панель подключится по SSH, установит себя, перенесёт ноды, настройки и сертификаты';
    }
}

function renderMigration(job) {
    renderMigrationCta(job);
    if (!job || job.state === 'idle') return;
    const list = document.getElementById('migSteps');
    if (migLastId !== job.id) {
        migLastId = job.id;
        list.innerHTML = job.steps.map((s, i) => `
            <li class="mig-step" data-state="" style="animation-delay:${i * 60}ms">
                <span class="mig-dot"></span>
                <div class="mig-body"><div class="mig-step-title">${escapeHtml(s.title)}</div><div class="mig-detail"></div></div>
            </li>`).join('');
        document.getElementById('migResult').innerHTML = '';
        document.getElementById('migFoot').dataset.state = '';
    }

    const relayBad = job.state === 'done' && job.result.relay && job.result.relay.nodes.some(n => n.state !== 'ok');
    const look = job.state === 'done' && (job.result.ports_ok === false || relayBad) ? 'warn' : job.state;
    const orb = document.getElementById('migOrb');
    if (orb.dataset.state !== look) {
        orb.dataset.state = look;
        orb.innerHTML = `<span class="msi">${MIG_ICONS[look] || 'rocket_launch'}</span>`;
    }
    const done = job.steps.filter(s => s.state === 'done').length;
    const curIdx = job.steps.findIndex(s => s.state === 'running');
    document.getElementById('migTitle').textContent = MIG_TITLES[look] || `Переносим на ${job.host}`;
    document.getElementById('migSub').textContent = job.state === 'running'
        ? `шаг ${curIdx + 1} из ${job.steps.length} · ${fmtElapsed(job.elapsed)}`
        : `${job.host} · за ${fmtElapsed(job.elapsed)}`;

    const bar = document.getElementById('migBar');
    const share = job.state === 'done' ? 1 : (done + (curIdx >= 0 ? 0.15 + 0.7 * job.progress : 0)) / job.steps.length;
    bar.firstElementChild.style.width = `${Math.max(3, share * 100)}%`;
    bar.classList.toggle('done', look === 'done');
    bar.classList.toggle('warn', look === 'warn');
    bar.classList.toggle('error', job.state === 'error' || job.state === 'cancelled');

    job.steps.forEach((s, i) => {
        const li = list.children[i];
        if (!li) return;
        if (li.dataset.state !== s.state) {
            li.dataset.state = s.state;
            const dot = li.querySelector('.mig-dot');
            dot.innerHTML = s.state === 'done' ? '<span class="msi">check</span>'
                : s.state === 'error' ? '<span class="msi">close</span>'
                : s.state === 'warn' ? '<span class="msi">priority_high</span>'
                : s.state === 'running' ? '' : String(i + 1);
        }
        let detail = s.detail || '';
        if (s.state === 'running' && s.key === 'data' && job.progress > 0 && job.progress < 1) detail += ` · ${Math.round(job.progress * 100)}%`;
        li.querySelector('.mig-detail').textContent = detail;
    });

    const log = document.getElementById('migLog');
    const text = job.log.join('\n');
    if (log.textContent !== text) {
        const atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
        log.textContent = text;
        if (atBottom) log.scrollTop = log.scrollHeight;
    }

    const result = document.getElementById('migResult');
    const foot = document.getElementById('migFoot');
    const footKey = job.state + (job.result.ports || []).map(p => p.status).join();
    if (foot.dataset.state === footKey) return;
    foot.dataset.state = footKey;
    if (job.state === 'running') {
        result.innerHTML = '';
        foot.innerHTML = `<button type="button" class="btn btn-text btn-danger" data-mig="cancel">Отменить</button>
            <button type="button" class="btn btn-tonal" data-mig="hide">Свернуть</button>`;
    } else if (job.state === 'done') {
        const r = job.result;
        const url = escapeHtml(r.url);
        const ports = (r.ports || []).map((p, i) => {
            const icon = p.status === 'open' ? 'check' : p.status === 'refused' ? 'priority_high' : 'block';
            return `<div class="port ${p.status}${p.required ? '' : ' optional'}" style="animation-delay:${i * 80}ms">
                <span class="msi">${icon}</span><div><b>${p.port}</b><span>${escapeHtml(p.purpose)} · ${PORT_TEXT[p.status]}</span></div></div>`;
        }).join('');
        const closed = (r.ports || []).filter(p => p.status !== 'open').map(p => p.port);
        const filtered = (r.ports || []).filter(p => p.status === 'filtered').map(p => p.port).join(', ');
        const refused = (r.ports || []).filter(p => p.status === 'refused').map(p => p.port).join(', ');
        const portHelp = (filtered ? `<p class="hint" style="margin-top:10px">Порт ${filtered} не отвечает снаружи. Фаервол на сервере панель уже настроила${r.firewall ? ` (${escapeHtml(r.firewall)})` : ''}, значит закрыто у хостинга: откройте TCP ${filtered} в его панели (firewall, security group) и нажмите «Проверить порты снова».</p>` : '')
            + (refused ? `<p class="hint" style="margin-top:6px">На порту ${refused} ничего не слушает: на новом сервере посмотрите <code>docker compose logs</code>.</p>` : '');
        const relayBad = r.relay ? r.relay.nodes.filter(n => n.state !== 'ok') : [];
        const relayHtml = relayBad.length ? `<p class="hint" style="margin-top:10px"><b>Не работают через новый сервер (${relayBad.length} из ${r.relay.total}):</b></p>
            <ul class="hint" style="margin:4px 0 0 18px;list-style:disc">${relayBad.map(n => `<li><b>${escapeHtml(n.name)}</b>: ${escapeHtml(n.text)}</li>`).join('')}</ul>` : '';
        result.innerHTML = `<div class="mig-result${r.ports_ok === false || relayBad.length ? ' warn' : ''}">
            <div class="t1">Новая панель работает: <a class="link mono" href="${url}" target="_blank" rel="noopener">${url}</a></div>
            <div class="hint" style="margin-top:4px">Логин тот же: <code>${escapeHtml(r.user)}</code>, пароль тоже прежний. Перенесено нод: ${r.nodes}</div>
            ${ports ? `<div class="port-grid">${ports}</div>` : ''}${portHelp}${relayHtml}
            <ol class="steps">
                <li>Клиенты подключаются к релею по его адресу: замените старый IP на новый в хостах Remnawave (адрес в подписках)${r.panel_domain ? `, A-запись домена панели <code>${escapeHtml(r.panel_domain)}</code> тоже на новый IP` : ''}</li>
                <li>Откройте новую панель и проверьте, что ноды в сети</li>
                <li>Когда всё работает, выключите панель здесь: <code>docker compose down</code></li>
            </ol></div>`;
        const recheck = closed.length ? `<button type="button" class="btn btn-tonal" data-mig="ports"><span class="msi">network_check</span><span>Проверить порты снова</span></button>` : '';
        foot.innerHTML = `<button type="button" class="btn btn-text" data-mig="hide">Закрыть</button>${recheck}
            <a class="btn btn-primary" href="${url}" target="_blank" rel="noopener"><span class="msi">open_in_new</span><span>Открыть новую панель</span></a>`;
    } else {
        const msg = job.state === 'cancelled' ? 'Перенос отменён. То, что успело установиться, осталось на сервере, повторный запуск продолжит с начала.'
            : `${escapeHtml(job.error)}. Подробности в журнале ниже, исправьте и запустите снова.`;
        result.innerHTML = `<div class="mig-result error"><div class="t1">${job.state === 'cancelled' ? 'Отменено' : 'Что-то пошло не так'}</div><div class="hint" style="margin-top:4px">${msg}</div></div>`;
        foot.innerHTML = `<button type="button" class="btn btn-text" data-mig="hide">Закрыть</button>
            <button type="button" class="btn btn-primary" data-mig="retry"><span class="msi">refresh</span><span>Попробовать снова</span></button>`;
        if (job.state === 'error') document.getElementById('migLogBox').open = true;
    }
}

async function fetchMigration() {
    try {
        const resp = await fetch('/api/migrate');
        if (!resp.ok) return null;
        const job = await resp.json();
        renderMigration(job);
        if (job.state !== 'running' && migPoll) {
            clearInterval(migPoll);
            migPoll = null;
        }
        return job;
    } catch (e) {
        return null;
    }
}

function startMigrationPoll() {
    if (!migPoll) migPoll = setInterval(fetchMigration, 1000);
}

async function loadMigrationStatus() {
    const job = await fetchMigration();
    if (job && job.state === 'running') startMigrationPoll();
}

async function openMigrateModal() {
    const job = await fetchMigration();
    migShow(!!job && job.state === 'running');
    if (job && job.state === 'running') startMigrationPoll();
    document.getElementById('migrateModal').classList.add('active');
}

async function submitMigration(event) {
    event.preventDefault();
    const val = id => document.getElementById(id).value;
    const payload = {
        host: val('migHost').trim(),
        port: parseInt(val('migPort'), 10) || 22,
        username: val('migUser').trim(),
        password: migAuth === 'password' ? val('migPassword') : '',
        private_key: migAuth === 'key' ? val('migKey') : '',
        passphrase: migAuth === 'key' ? val('migPassphrase') : '',
        overwrite: document.getElementById('migOverwrite').checked,
    };
    const btn = document.getElementById('btnStartMigrate');
    btn.disabled = true;
    try {
        const resp = await fetch('/api/migrate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        const data = await resp.json();
        if (!resp.ok) {
            const detail = Array.isArray(data.detail) ? 'Проверьте адрес, порт и пользователя' : data.detail;
            showToast(detail || 'Ошибка', 'error');
            return;
        }
        // secrets are not kept in the page once the server has them
        ['migPassword', 'migKey', 'migPassphrase'].forEach(id => { document.getElementById(id).value = ''; });
        document.getElementById('migLogBox').open = false;
        migShow(true);
        renderMigration(data.job);
        startMigrationPoll();
    } catch (e) {
        showToast('Сеть недоступна', 'error');
    } finally {
        btn.disabled = false;
    }
}

function bindMigration() {
    const modal = document.getElementById('migrateModal');
    if (!modal) return;
    document.getElementById('btnOpenMigrate').addEventListener('click', openMigrateModal);
    document.getElementById('migrateForm').addEventListener('submit', submitMigration);
    document.querySelectorAll('#migAuthSeg [data-auth]').forEach(b => b.addEventListener('click', () => migSetAuth(b.dataset.auth)));
    modal.addEventListener('click', async (e) => {
        const act = e.target.closest('[data-mig]')?.dataset.mig;
        if (act === 'hide') modal.classList.remove('active');
        if (act === 'retry') migShow(false);
        if (act === 'ports') {
            const btn = e.target.closest('[data-mig]');
            btn.disabled = true;
            try {
                const resp = await fetch('/api/migrate/ports', { method: 'POST' });
                const data = await resp.json();
                if (!resp.ok) { showToast(data.detail || 'Ошибка', 'error'); return; }
                showToast(data.message, data.job.result.ports_ok ? 'success' : 'error');
                renderMigration(data.job);
            } finally {
                btn.disabled = false;
            }
        }
        if (act === 'cancel') {
            await postWithToast('/api/migrate/cancel', {});
            fetchMigration();
        }
    });
}

// ==============================================================================
// BACKUP & TELEGRAM MANAGEMENT CONTROLLER
// ==============================================================================

async function loadBackupsAndTelegram() {
    const listContainer = document.getElementById('backupListContainer');
    const emptyState = document.getElementById('backupEmptyState');
    const countBadge = document.getElementById('backupCountBadge');

    try {
        const resp = await fetch('/api/backups');
        if (!resp.ok) return;
        const data = await resp.json();

        // 1. Populate Telegram Settings
        if (data.telegram) {
            const botTokenInput = document.getElementById('tgBotTokenInput');
            const chatIdInput = document.getElementById('tgChatIdInput');
            const topicIdInput = document.getElementById('tgTopicIdInput');
            const autoBackupInput = document.getElementById('tgAutoBackupInput');

            if (botTokenInput) botTokenInput.value = data.telegram.bot_token || '';
            if (chatIdInput) chatIdInput.value = data.telegram.chat_id || '';
            if (topicIdInput) topicIdInput.value = data.telegram.topic_id || '';
            if (autoBackupInput) autoBackupInput.checked = !!data.telegram.auto_backup;
        }

        // 2. Populate Backups List
        const backups = data.backups || [];
        if (countBadge) countBadge.textContent = backups.length;

        if (backups.length === 0) {
            if (listContainer) listContainer.innerHTML = '';
            if (emptyState) emptyState.classList.remove('hidden');
            return;
        }

        if (emptyState) emptyState.classList.add('hidden');
        if (listContainer) {
            listContainer.innerHTML = backups.map(b => `
                <div class="backup-row">
                    <div class="min-w-0">
                        <div class="mono t1 truncate" style="font-size:13px" title="${escapeHtml(b.filename)}">${escapeHtml(b.filename)}</div>
                        <div class="mono t3 truncate" style="font-size:12px;margin-top:2px">${escapeHtml(b.created_at)} · ${escapeHtml(b.size_formatted)} · ${b.nodes_count} нод</div>
                    </div>
                    <div class="flex items-center gap-1 shrink-0">
                        <button type="button" class="btn-restore-backup btn btn-secondary btn-sm" data-filename="${escapeHtml(b.filename)}" title="Восстановить эту версию"><span class="msi">restore</span><span>Восстановить</span></button>
                        <a href="/api/backups/${encodeURIComponent(b.filename)}/download" class="btn btn-icon" title="Скачать"><span class="msi">download</span></a>
                        <button type="button" class="btn-send-tg-backup btn btn-icon" data-filename="${escapeHtml(b.filename)}" title="Отправить в Telegram"><span class="msi">send</span></button>
                        <button type="button" class="btn-delete-backup btn btn-icon btn-danger" data-filename="${escapeHtml(b.filename)}" title="Удалить"><span class="msi">delete</span></button>
                    </div>
                </div>
            `).join('');
        }

        if (window.lucide) {
            lucide.createIcons();
        }
    } catch (e) {
        console.error("Error loading backups:", e);
    }
}

const SETTINGS_TABS = {
    'stream': { btn: 'tabSettingsStreamBtn', pane: 'paneSettingsStream' },
    'telegram': { btn: 'tabSettingsTelegramBtn', pane: 'paneSettingsTelegram' },
    'theme': { btn: 'tabSettingsThemeBtn', pane: 'paneSettingsTheme' },
    'domain': { btn: 'tabSettingsDomainBtn', pane: 'paneSettingsDomain' },
    'backup': { btn: 'tabSettingsBackupBtn', pane: 'paneSettingsBackup' },
    'nginx': { btn: 'tabSettingsNginxBtn', pane: 'paneSettingsNginx' }
};

function switchSettingsTab(tabName) {
    const tabs = SETTINGS_TABS;

    Object.keys(tabs).forEach(name => {
        const btn = document.getElementById(tabs[name].btn);
        const pane = document.getElementById(tabs[name].pane);
        if (name === tabName) {
            if (btn) btn.classList.add('active');
            if (pane) {
                pane.classList.remove('hidden');
                pane.classList.add('active');
            }
        } else {
            if (btn) btn.classList.remove('active');
            if (pane) {
                pane.classList.add('hidden');
                pane.classList.remove('active');
            }
        }
    });

    if (tabName === 'stream') {
        loadStreamSettings();
    } else if (tabName === 'nginx') {
        loadNginxConfigPreview();
    } else if (tabName === 'domain') {
        loadPanelDomainSettings();
    } else if (tabName === 'backup') {
        loadBackupsAndTelegram();
        loadBackupSchedule();
        loadMigrationStatus();
    } else if (tabName === 'telegram') {
        loadBackupsAndTelegram();
        loadTgLogSettings();
    }

    if (window.lucide) {
        lucide.createIcons();
    }
}

function openSettingsModal(initialTab = 'stream') {
    const modal = document.getElementById('settingsModal');
    if (!modal) return;
    switchSettingsTab(initialTab);
    modal.classList.add('active');
    if (window.lucide) lucide.createIcons();
}

function closeSettingsModal() {
    const modal = document.getElementById('settingsModal');
    if (modal) modal.classList.remove('active');
}

// Event Listeners Initialization
document.addEventListener('DOMContentLoaded', () => {
    // Theme initialization (Default: 'dark' OLED monochrome)
    let initialTheme = 'dark';
    try {
        const storedTheme = localStorage.getItem('relay_theme');
        if (storedTheme) {
            initialTheme = storedTheme;
        }
    } catch (e) {}
    setTheme(initialTheme, false);
    // Auto-refresh interval initialization (default 30s)
    let initialInterval = 30000;
    try {
        const stored = localStorage.getItem('relay_poll_interval');
        if (stored && ['2500', '30000', '300000'].includes(stored)) {
            initialInterval = parseInt(stored);
        }
    } catch (e) {}

    const streamForm = document.getElementById('formStreamSettings');
    if (streamForm) streamForm.addEventListener('submit', saveStreamSettings);
    bindMigration();
    bindRelayCheck();
    bindUninstall();
    const bkForm = document.getElementById('formBackupSchedule');
    if (bkForm) bkForm.addEventListener('submit', saveBackupSchedule);
    const tgLogForm = document.getElementById('formTgLog');
    if (tgLogForm) tgLogForm.addEventListener('submit', saveTgLogSettings);
    const btnTgReport = document.getElementById('btnSendTgReport');
    if (btnTgReport) btnTgReport.addEventListener('click', () => postWithToast('/api/settings/telegram/report', {}, btnTgReport));
    const streamAction = document.getElementById('streamDefaultAction');
    if (streamAction) streamAction.addEventListener('change', syncDefaultUpstreamField);

    // Initial fetch and start interval
    fetchStatus();
    setPollInterval(initialInterval, false);

    // Interval selector buttons
    document.querySelectorAll('.poll-interval-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const ms = parseInt(btn.dataset.interval);
            setPollInterval(ms, true);
            fetchStatus();
        });
    });

    if (window.lucide) {
        lucide.createIcons();
    }

    // Modal controls - Add Node
    const addModal = document.getElementById('addModal');
    const openAddModal = () => {
        const form = document.getElementById('formAddNode');
        if (form) form.reset();
        const countryInput = document.getElementById('nodeCountry');
        if (countryInput) countryInput.value = 'NL';
        updateModalFlagPreview();
        if (addModal) addModal.classList.add('active');
        const nameInput = document.getElementById('nodeName');
        if (nameInput) nameInput.focus();
    };
    const closeAddModal = () => {
        if (addModal) addModal.classList.remove('active');
    };

    const btnOpenAddModal = document.getElementById('btnOpenAddModal');
    if (btnOpenAddModal) btnOpenAddModal.addEventListener('click', openAddModal);

    const btnMobileAdd = document.getElementById('btnMobileAdd');
    if (btnMobileAdd) btnMobileAdd.addEventListener('click', openAddModal);

    const emptyBtn = document.getElementById('btnEmptyAdd');
    if (emptyBtn) emptyBtn.addEventListener('click', openAddModal);

    const btnCloseAddModal = document.getElementById('btnCloseAddModal');
    if (btnCloseAddModal) btnCloseAddModal.addEventListener('click', closeAddModal);

    const btnCancelAdd = document.getElementById('btnCancelAdd');
    if (btnCancelAdd) btnCancelAdd.addEventListener('click', closeAddModal);

    // Modal controls - Unified Settings Modal (Theme, Domain 443, Nginx Config)
    const btnOpenSettingsModal = document.getElementById('btnOpenSettingsModal');
    const btnMobileSettings = document.getElementById('btnMobileSettings');
    const btnCloseSettingsModal = document.getElementById('btnCloseSettingsModal');
    const btnCloseSettingsModalBtn = document.getElementById('btnCloseSettingsModalBtn');

    if (btnOpenSettingsModal) btnOpenSettingsModal.addEventListener('click', () => openSettingsModal('theme'));
    if (btnMobileSettings) btnMobileSettings.addEventListener('click', () => openSettingsModal('theme'));
    if (btnCloseSettingsModal) btnCloseSettingsModal.addEventListener('click', closeSettingsModal);
    if (btnCloseSettingsModalBtn) btnCloseSettingsModalBtn.addEventListener('click', closeSettingsModal);

    // Tab switcher navigation inside Settings Modal
    for (const [name, { btn }] of Object.entries(SETTINGS_TABS)) {
        const el = document.getElementById(btn);
        if (el) el.addEventListener('click', () => switchSettingsTab(name));
    }

    // Backups & Telegram controls
    const btnCreateBackup = document.getElementById('btnCreateBackup');
    if (btnCreateBackup) {
        btnCreateBackup.addEventListener('click', async () => {
            const chkSendTg = document.getElementById('chkSendTgOnCreate');
            const shouldSendTg = chkSendTg ? chkSendTg.checked : false;

            btnCreateBackup.disabled = true;
            btnCreateBackup.classList.add('opacity-50');
            const originalText = btnCreateBackup.innerHTML;
            btnCreateBackup.innerHTML = '<span>Создание…</span>';

            try {
                const resp = await fetch('/api/backups/create', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ send_tg: shouldSendTg })
                });
                const data = await resp.json();
                if (!resp.ok) {
                    showToast(data.detail || 'Ошибка создания бекапа', 'error');
                } else {
                    let msg = `Бекап ${data.backup?.filename || ''} создан`;
                    if (data.backup?.telegram_sent) {
                        msg += ', отправлен в Telegram';
                    } else if (data.backup?.telegram_error) {
                        msg += ` (ошибка TG: ${data.backup.telegram_error})`;
                    }
                    showToast(msg, data.backup?.telegram_error ? 'error' : 'success');
                    await loadBackupsAndTelegram();
                }
            } catch (err) {
                showToast('Ошибка сети при создании бекапа', 'error');
            } finally {
                btnCreateBackup.disabled = false;
                btnCreateBackup.classList.remove('opacity-50');
                btnCreateBackup.innerHTML = originalText;
                if (window.lucide) lucide.createIcons();
            }
        });
    }

    const btnRefreshBackups = document.getElementById('btnRefreshBackups');
    if (btnRefreshBackups) {
        btnRefreshBackups.addEventListener('click', () => {
            loadBackupsAndTelegram();
            showToast('Список бекапов обновлен');
        });
    }

    const btnSaveTgSettings = document.getElementById('btnSaveTgSettings');
    if (btnSaveTgSettings) {
        btnSaveTgSettings.addEventListener('click', async () => {
            const botToken = (document.getElementById('tgBotTokenInput')?.value || '').trim();
            const chatId = (document.getElementById('tgChatIdInput')?.value || '').trim();
            const topicId = (document.getElementById('tgTopicIdInput')?.value || '').trim();
            const autoBackup = !!document.getElementById('tgAutoBackupInput')?.checked;

            btnSaveTgSettings.disabled = true;
            try {
                const resp = await fetch('/api/settings/telegram', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        bot_token: botToken,
                        chat_id: chatId,
                        topic_id: topicId,
                        auto_backup: autoBackup
                    })
                });
                const data = await resp.json();
                if (!resp.ok) {
                    showToast(data.detail || 'Ошибка сохранения настроек Telegram', 'error');
                } else {
                    showToast(data.message || 'Настройки Telegram сохранены', 'success');
                }
            } catch (e) {
                showToast('Сетевая ошибка', 'error');
            } finally {
                btnSaveTgSettings.disabled = false;
            }
        });
    }

    const btnTestTgSettings = document.getElementById('btnTestTgSettings');
    if (btnTestTgSettings) {
        btnTestTgSettings.addEventListener('click', async () => {
            const botToken = (document.getElementById('tgBotTokenInput')?.value || '').trim();
            const chatId = (document.getElementById('tgChatIdInput')?.value || '').trim();
            const topicId = (document.getElementById('tgTopicIdInput')?.value || '').trim();

            if (!botToken || !chatId) {
                showToast('Укажите токен бота и Chat ID', 'error');
                return;
            }

            btnTestTgSettings.disabled = true;
            const orig = btnTestTgSettings.innerHTML;
            btnTestTgSettings.innerHTML = '<span>Отправка…</span>';
            try {
                const resp = await fetch('/api/settings/telegram/test', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        bot_token: botToken,
                        chat_id: chatId,
                        topic_id: topicId
                    })
                });
                const data = await resp.json();
                if (!resp.ok) {
                    showToast(data.detail || 'Ошибка отправки в Telegram', 'error');
                } else {
                    showToast(data.message || 'Тестовое сообщение отправлено', 'success');
                }
            } catch (e) {
                showToast('Ошибка сети при проверке Telegram', 'error');
            } finally {
                btnTestTgSettings.disabled = false;
                btnTestTgSettings.innerHTML = orig;
                if (window.lucide) lucide.createIcons();
            }
        });
    }

    const fileBackupUpload = document.getElementById('fileBackupUpload');
    if (fileBackupUpload) {
        fileBackupUpload.addEventListener('change', async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;

            const shouldRestore = confirm(`Файл "${file.name}" выбран.\n\nВосстановить (откатить) конфигурацию сразу после загрузки?`);
            const formData = new FormData();
            formData.append('file', file);
            formData.append('restore_now', shouldRestore ? 'true' : 'false');

            showToast('Загрузка резервной копии…', 'success');
            try {
                const resp = await fetch('/api/backups/upload', {
                    method: 'POST',
                    body: formData
                });
                const data = await resp.json();
                if (!resp.ok) {
                    showToast(data.detail || 'Ошибка загрузки бекапа', 'error');
                } else {
                    showToast(data.message || 'Бекап успешно загружен', 'success');
                    await loadBackupsAndTelegram();
                    if (shouldRestore) {
                        fetchStatus();
                    }
                }
            } catch (err) {
                showToast('Ошибка сети при загрузке бекапа', 'error');
            } finally {
                fileBackupUpload.value = '';
            }
        });
    }

    // Delegated actions for Backups list (Restore / Send TG / Delete)
    const backupListContainer = document.getElementById('backupListContainer');
    if (backupListContainer) {
        backupListContainer.addEventListener('click', async (e) => {
            const restoreBtn = e.target.closest('.btn-restore-backup');
            const sendTgBtn = e.target.closest('.btn-send-tg-backup');
            const deleteBtn = e.target.closest('.btn-delete-backup');

            // 1. Rollback / Restore
            if (restoreBtn) {
                const filename = restoreBtn.dataset.filename;
                if (!confirm(`Вы действительно хотите откатить конфигурацию к бекапу "${filename}"?\n\nВсе текущие ноды и настройки Nginx будут заменены на состояние из этого архива.`)) {
                    return;
                }

                restoreBtn.disabled = true;
                showToast('Откат конфигурации…', 'success');
                try {
                    const resp = await fetch(`/api/backups/${encodeURIComponent(filename)}/restore`, { method: 'POST' });
                    const data = await resp.json();
                    if (!resp.ok) {
                        showToast(data.detail || 'Ошибка при откате бекапа', 'error');
                    } else {
                        showToast('Конфигурация восстановлена', 'success');
                        await fetchStatus();
                        await loadBackupsAndTelegram();
                    }
                } catch (err) {
                    showToast('Ошибка сети при восстановлении', 'error');
                } finally {
                    restoreBtn.disabled = false;
                }
                return;
            }

            // 2. Send to Telegram
            if (sendTgBtn) {
                const filename = sendTgBtn.dataset.filename;
                sendTgBtn.disabled = true;
                showToast('Отправка в Telegram…', 'success');
                try {
                    const resp = await fetch(`/api/backups/${encodeURIComponent(filename)}/send-tg`, { method: 'POST' });
                    const data = await resp.json();
                    if (!resp.ok) {
                        showToast(data.detail || 'Ошибка отправки в Telegram', 'error');
                    } else {
                        showToast('Бекап отправлен в Telegram', 'success');
                    }
                } catch (err) {
                    showToast('Ошибка сети при отправке', 'error');
                } finally {
                    sendTgBtn.disabled = false;
                }
                return;
            }

            // 3. Delete backup
            if (deleteBtn) {
                const filename = deleteBtn.dataset.filename;
                if (!confirm(`Удалить резервную копию "${filename}"?`)) {
                    return;
                }

                deleteBtn.disabled = true;
                try {
                    const resp = await fetch(`/api/backups/${encodeURIComponent(filename)}`, { method: 'DELETE' });
                    const data = await resp.json();
                    if (!resp.ok) {
                        showToast(data.detail || 'Ошибка при удалении', 'error');
                    } else {
                        showToast('Резервная копия удалена', 'success');
                        await loadBackupsAndTelegram();
                    }
                } catch (err) {
                    showToast('Ошибка сети при удалении', 'error');
                }
            }
        });
    }

    // Theme selector cards
    document.getElementById('styles').addEventListener('click', e => {
        const card = e.target.closest('.style-card');
        if (!card) return;
        applyStyle(card.dataset.styleVal); // looks/ios.js, remembers the choice itself
        setTheme(document.documentElement.dataset.theme, false); // charts take their colours from CSS
    });

    document.querySelectorAll('.theme-card').forEach(card => {
        card.addEventListener('click', () => {
            const val = card.dataset.themeVal;
            if (val) {
                setTheme(val, true);
                showToast(`Тема: ${card.querySelector('.t1')?.textContent || val}`);
            }
        });
    });

    // Nginx Config tab buttons
    const btnRefreshConfig = document.getElementById('btnRefreshConfig');
    if (btnRefreshConfig) btnRefreshConfig.addEventListener('click', loadNginxConfigPreview);

    const btnCopyConfig = document.getElementById('btnCopyConfig');
    if (btnCopyConfig) {
        btnCopyConfig.addEventListener('click', () => {
            const codeElem = document.getElementById('configCodeContent');
            if (!codeElem) return;
            navigator.clipboard.writeText(codeElem.textContent).then(() => {
                showToast('Конфигурация Nginx скопирована');
            });
        });
    }

    // Modal controls - Details Modal
    const btnCloseDetailsModal = document.getElementById('btnCloseDetailsModal');
    if (btnCloseDetailsModal) btnCloseDetailsModal.addEventListener('click', closeDetailsModal);

    const btnCancelEdit = document.getElementById('btnCancelEdit');
    if (btnCancelEdit) btnCancelEdit.addEventListener('click', closeDetailsModal);

    // Tab buttons inside Details Modal
    const tabAnalyticsBtn = document.getElementById('tabAnalyticsBtn');
    if (tabAnalyticsBtn) {
        tabAnalyticsBtn.addEventListener('click', () => switchDetailsTab('analytics'));
    }

    const tabSettingsBtn = document.getElementById('tabSettingsBtn');
    if (tabSettingsBtn) {
        tabSettingsBtn.addEventListener('click', () => switchDetailsTab('settings'));
    }

    // Flag & Emoji Chips for Add Modal
    document.querySelectorAll('.flag-chip:not(.edit-flag-chip)').forEach(chip => {
        chip.addEventListener('click', () => {
            const flag = chip.dataset.flag;
            const input = document.getElementById('nodeCountry');
            if (input && flag) {
                input.value = flag.toUpperCase();
                updateModalFlagPreview();
            }
        });
    });

    const countryInput = document.getElementById('nodeCountry');
    if (countryInput) {
        countryInput.addEventListener('input', updateModalFlagPreview);
    }

    // Flag & Emoji Chips for Edit Modal
    document.querySelectorAll('.edit-flag-chip').forEach(chip => {
        chip.addEventListener('click', () => {
            const flag = chip.dataset.flag;
            const input = document.getElementById('editNodeCountry');
            if (input && flag) {
                input.value = flag.toUpperCase();
                updateEditFlagPreview();
            }
        });
    });

    const editCountryInput = document.getElementById('editNodeCountry');
    if (editCountryInput) {
        editCountryInput.addEventListener('input', updateEditFlagPreview);
    }

    // Handle Form Add Node Submit
    const formAddNode = document.getElementById('formAddNode');
    if (formAddNode) {
        formAddNode.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (isSubmitting) return;

            const submitBtn = document.getElementById('btnSubmitAdd');
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'Проверка…';
            }
            isSubmitting = true;

            const formData = new FormData(e.target);
            const countryVal = formData.get('country_code') || 'NL';
            const payload = {
                name: formData.get('name'),
                domain: formData.get('domain'),
                upstream_host: formData.get('upstream_host') || formData.get('domain'),
                port: parseInt(formData.get('port')),
                country_code: countryVal.trim()
            };

            try {
                const resp = await fetch('/api/nodes', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });

                const data = await resp.json();
                if (!resp.ok) {
                    showToast(data.detail || 'Ошибка добавления сервера', 'error');
                } else {
                    showToast(data.message || 'Сервер успешно добавлен', 'success');
                    closeAddModal();
                    fetchStatus();
                }
            } catch (err) {
                showToast('Сетевая ошибка при добавлении сервера', 'error');
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Добавить и применить';
                }
                isSubmitting = false;
            }
        });
    }

    // Handle Form Edit Node Submit
    const formEditNode = document.getElementById('formEditNode');
    if (formEditNode) {
        formEditNode.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (isSubmitting) return;

            const submitBtn = document.getElementById('btnSubmitEditNode');
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'Проверка…';
            }
            isSubmitting = true;

            const formData = new FormData(e.target);
            const nodeId = formData.get('node_id');
            const countryVal = formData.get('country_code') || 'NL';
            const payload = {
                name: formData.get('name'),
                domain: formData.get('domain'),
                upstream_host: formData.get('upstream_host') || formData.get('domain'),
                port: parseInt(formData.get('port')),
                country_code: countryVal.trim()
            };

            try {
                const resp = await fetch(`/api/nodes/${nodeId}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });

                const data = await resp.json();
                if (!resp.ok) {
                    showToast(data.detail || 'Ошибка сохранения настроек', 'error');
                } else {
                    showToast(data.message || 'Параметры ноды сохранены', 'success');
                    await fetchStatus();
                    if (activeDetailsNodeId) {
                        const updated = cachedNodes.find(n => n.id === parseInt(nodeId));
                        if (updated) updateDetailsModalContent(updated);
                    }
                    switchDetailsTab('analytics');
                }
            } catch (err) {
                showToast('Сетевая ошибка при сохранении настроек', 'error');
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Сохранить';
                }
                isSubmitting = false;
            }
        });
    }

    // Panel Domain & Port 443 tab inputs & controls
    const panelDomainInput = document.getElementById('panelDomainInput');
    const panelPortInput = document.getElementById('panelPortInput');
    const btnCopyPanelUrl = document.getElementById('btnCopyPanelUrl');
    const certTypeLetsEncrypt = document.getElementById('certTypeLetsEncrypt');
    const certTypeSelf = document.getElementById('certTypeSelf');
    const certTypeCustom = document.getElementById('certTypeCustom');
    const customCertContainer = document.getElementById('customCertContainer');
    const btnIssueLetsEncrypt = document.getElementById('btnIssueLetsEncrypt');

    if (panelDomainInput) panelDomainInput.addEventListener('input', updatePanelPreviewUrl);
    if (panelPortInput) panelPortInput.addEventListener('input', updatePanelPreviewUrl);

    if (certTypeLetsEncrypt) {
        certTypeLetsEncrypt.addEventListener('change', () => {
            if (customCertContainer) customCertContainer.classList.add('hidden');
        });
    }

    if (certTypeSelf) {
        certTypeSelf.addEventListener('change', () => {
            if (customCertContainer) customCertContainer.classList.add('hidden');
        });
    }

    if (certTypeCustom) {
        certTypeCustom.addEventListener('change', () => {
            if (customCertContainer) customCertContainer.classList.remove('hidden');
        });
    }

    if (btnIssueLetsEncrypt) {
        btnIssueLetsEncrypt.addEventListener('click', async () => {
            const domainVal = (panelDomainInput?.value || '').trim();
            if (!domainVal) {
                showToast('Сначала введите доменное имя панели', 'error');
                return;
            }

            btnIssueLetsEncrypt.disabled = true;
            const origHtml = btnIssueLetsEncrypt.innerHTML;
            btnIssueLetsEncrypt.innerHTML = '<span>Выпуск SSL…</span>';
            showToast('Запрос доверенного сертификата в Let\'s Encrypt…', 'success');

            try {
                const resp = await fetch('/api/settings/panel-domain/issue-cert', { method: 'POST' });
                const data = await resp.json();
                if (!resp.ok) {
                    showToast(data.detail || 'Не удалось получить сертификат Let\'s Encrypt', 'error');
                } else {
                    showToast(data.message || 'Сертификат Let\'s Encrypt получен', 'success');
                    if (certTypeLetsEncrypt) certTypeLetsEncrypt.checked = true;
                    if (customCertContainer) customCertContainer.classList.add('hidden');
                    await fetchStatus();
                }
            } catch (e) {
                showToast('Ошибка сети при выпуске сертификата', 'error');
            } finally {
                btnIssueLetsEncrypt.disabled = false;
                btnIssueLetsEncrypt.innerHTML = origHtml;
                if (window.lucide) lucide.createIcons();
            }
        });
    }

    if (btnCopyPanelUrl) {
        btnCopyPanelUrl.addEventListener('click', () => {
            const previewText = document.getElementById('panelPreviewUrl');
            if (!previewText) return;
            navigator.clipboard.writeText(previewText.textContent).then(() => {
                showToast('URL панели скопирован');
            });
        });
    }

    // Handle Form Panel Domain Submit
    const formPanelDomain = document.getElementById('formPanelDomain');
    if (formPanelDomain) {
        formPanelDomain.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (isSubmitting) return;

            const submitBtn = document.getElementById('btnSubmitPanelDomain');
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'Проверка…';
            }
            isSubmitting = true;

            const formData = new FormData(e.target);
            const isEnabled = document.getElementById('panelDomainEnabled').checked;
            const certType = formData.get('cert_type') || 'self_signed';
            
            // Clean domain input: strip https://, http://, ports, slashes
            let rawDomain = (formData.get('domain') || '').trim();
            let cleanDomain = rawDomain.replace(/^https?:\/\//i, '').split('/')[0].split(':')[0].trim().toLowerCase();

            const payload = {
                enabled: isEnabled,
                domain: cleanDomain,
                port: parseInt(formData.get('port') || '443'),
                cert_type: certType,
                custom_cert: formData.get('custom_cert') || '',
                custom_key: formData.get('custom_key') || ''
            };

            try {
                let resp = await fetch('/api/settings/panel-domain', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });

                if (resp.status === 404) {
                    resp = await fetch('/api/panel-domain', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload)
                    });
                }

                const data = await resp.json();
                if (!resp.ok) {
                    let errMsg = data.detail || 'Ошибка настройки домена панели';
                    if (resp.status === 404) {
                        errMsg = 'Сервер вернул 404. Перезапустите службу: systemctl restart nginx_relayer';
                    }
                    showToast(errMsg, 'error');
                } else {
                    showToast(data.message || 'Настройки домена панели сохранены', 'success');
                    closeSettingsModal();
                    await fetchStatus();
                }
            } catch (err) {
                showToast('Сетевая ошибка при сохранении настроек', 'error');
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Применить';
                }
                isSubmitting = false;
            }
        });
    }

    // Backwards-compatible aliases if legacy buttons or triggers exist
    const btnViewConfig = document.getElementById('btnViewConfig');
    if (btnViewConfig) btnViewConfig.addEventListener('click', () => openSettingsModal('nginx'));
    const btnMobileConfig = document.getElementById('btnMobileConfig');
    if (btnMobileConfig) btnMobileConfig.addEventListener('click', () => openSettingsModal('nginx'));
    const btnOpenPanelDomainModal = document.getElementById('btnOpenPanelDomainModal');
    if (btnOpenPanelDomainModal) btnOpenPanelDomainModal.addEventListener('click', () => openSettingsModal('domain'));
    const btnMobileDomain = document.getElementById('btnMobileDomain');
    if (btnMobileDomain) btnMobileDomain.addEventListener('click', () => openSettingsModal('domain'));

    // Delegated actions for cards (Details / Toggle / Delete)
    const container = document.getElementById('nodesContainer');
    if (container) {
        container.addEventListener('click', async (e) => {
            const detailsBtn = e.target.closest('.btn-details');
            const toggleBtn = e.target.closest('.btn-toggle');
            const deleteBtn = e.target.closest('.btn-delete');

            if (detailsBtn) {
                const id = parseInt(detailsBtn.dataset.id);
                openDetailsModal(id);
                return;
            }

            if (toggleBtn) {
                const id = toggleBtn.dataset.id;
                toggleBtn.disabled = true;
                try {
                    const resp = await fetch(`/api/nodes/${id}/toggle`, { method: 'POST' });
                    const data = await resp.json();
                    if (!resp.ok) {
                        showToast(data.detail || 'Ошибка изменения статуса', 'error');
                    } else {
                        showToast('Статус ноды обновлен в Nginx', 'success');
                        fetchStatus();
                    }
                } catch (err) {
                    showToast('Ошибка сети', 'error');
                }
            }

            if (deleteBtn) {
                const id = deleteBtn.dataset.id;
                const name = deleteBtn.dataset.name;
                if (!confirm(`Удалить сервер "${name}"? Он будет исключён из маршрутизации Nginx.`)) {
                    return;
                }
                deleteBtn.disabled = true;
                try {
                    const resp = await fetch(`/api/nodes/${id}`, { method: 'DELETE' });
                    const data = await resp.json();
                    if (!resp.ok) {
                        showToast(data.detail || 'Ошибка при удалении', 'error');
                    } else {
                        showToast('Сервер удален из Nginx', 'success');
                        if (activeDetailsNodeId === parseInt(id)) {
                            closeDetailsModal();
                        }
                        fetchStatus();
                    }
                } catch (err) {
                    showToast('Ошибка сети при удалении', 'error');
                }
            }
        });
    }
});
