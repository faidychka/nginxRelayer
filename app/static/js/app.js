// ==============================================================================
// NGINX STREAM RELAY - FRONTEND ENGINE
// Dark OLED Liquid Glassmorphism with Semantic Accents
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
    if (!countryCodeOrEmoji) {
        return '<span class="emoji-flag text-2xl select-none">🌐</span>';
    }
    const code = getCountryCode(countryCodeOrEmoji);
    if (code) {
        const width = size === 'large' ? 32 : 26;
        const height = size === 'large' ? 22 : 18;
        return `<img src="https://flagcdn.com/w80/${code}.png" 
                     srcset="https://flagcdn.com/w160/${code}.png 2x" 
                     width="${width}" 
                     height="${height}" 
                     alt="${code.toUpperCase()}" 
                     class="flag-img rounded-[4px] shadow-sm inline-block object-cover border border-white/20 select-none pointer-events-none" 
                     onerror="this.outerHTML='<span class=\\'emoji-flag text-xl\\'>${escapeHtml(countryCodeOrEmoji)}</span>'">`;
    }
    return `<span class="emoji-flag text-2xl select-none leading-none">${escapeHtml(countryCodeOrEmoji)}</span>`;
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
    toast.className = 'toast-pill pointer-events-auto';

    const icon = type === 'success' 
        ? '<span class="w-2 h-2 rounded-full bg-emerald-400"></span>' 
        : '<span class="w-2 h-2 rounded-full bg-red-400"></span>';

    toast.innerHTML = `
        ${icon}
        <span class="text-xs font-medium text-white">${escapeHtml(message)}</span>
    `;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(8px)';
        toast.style.transition = 'all 0.2s ease-out';
        setTimeout(() => toast.remove(), 200);
    }, 3500);
}

// Helper: Get theme colors for canvas charts
function getThemeColors() {
    const theme = document.documentElement.getAttribute('data-theme') || 'dark';
    if (theme === 'light') {
        return {
            rx: '#0284c7',        // sky-600 (clean crisp blue on white)
            tx: '#475569',        // slate-600 (clean charcoal on white)
            rxFill: 'rgba(2, 132, 199, 0.12)',
            gridLine: 'rgba(0, 0, 0, 0.08)',
            text: 'rgba(0, 0, 0, 0.45)',
        };
    } else if (theme === 'red-blue') {
        return {
            rx: '#38bdf8',        // electric sky blue (RX/download)
            tx: '#ef4444',        // crimson red (TX/upload)
            rxFill: 'rgba(56, 189, 248, 0.18)',
            gridLine: 'rgba(56, 189, 248, 0.12)',
            text: 'rgba(255, 255, 255, 0.35)',
        };
    } else {
        // default: 'dark' OLED monochrome
        return {
            rx: '#38bdf8',        // sky-400
            tx: '#cbd5e1',        // slate-300
            rxFill: 'rgba(56, 189, 248, 0.16)',
            gridLine: 'rgba(255, 255, 255, 0.07)',
            text: 'rgba(255, 255, 255, 0.3)',
        };
    }
}

// Clean Sharp Sparkline Canvas Drawer (No blurry neon glow)
function drawSparkline(canvas, history) {
    if (!canvas || !history || history.length < 2) return;
    const ctx = canvas.getContext('2d');
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.width = canvas.offsetWidth * ratio || canvas.offsetWidth;
    const height = canvas.height = canvas.offsetHeight * ratio || canvas.offsetHeight;

    ctx.clearRect(0, 0, width, height);

    let maxVal = 1024; // baseline 1 KB/s minimum scale
    for (const pt of history) {
        if (pt.rx > maxVal) maxVal = pt.rx;
        if (pt.tx > maxVal) maxVal = pt.tx;
    }

    const padding = 5 * ratio;
    const plotHeight = height - padding * 2;
    const step = width / (history.length - 1);
    const colors = getThemeColors();

    // 1. Draw RX Line
    ctx.beginPath();
    ctx.strokeStyle = colors.rx;
    ctx.lineWidth = 1.6 * ratio;
    history.forEach((pt, i) => {
        const x = i * step;
        const y = height - padding - (pt.rx / maxVal) * plotHeight;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // 2. Draw TX Line
    ctx.beginPath();
    ctx.strokeStyle = colors.tx;
    ctx.lineWidth = 1.4 * ratio;
    history.forEach((pt, i) => {
        const x = i * step;
        const y = height - padding - (pt.tx / maxVal) * plotHeight;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    });
    ctx.stroke();
}

// Large Detailed Bandwidth Canvas Chart
function drawDetailedChart(canvas, history) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.width = canvas.offsetWidth * ratio || 600;
    const height = canvas.height = canvas.offsetHeight * ratio || 190;

    ctx.clearRect(0, 0, width, height);

    if (!history || history.length < 2) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.font = `${12 * ratio}px monospace`;
        ctx.textAlign = 'center';
        ctx.fillText('Ожидание накопления телеметрии...', width / 2, height / 2);
        return;
    }

    let maxVal = 2048; // minimum 2 KB/s scale
    for (const pt of history) {
        if (pt.rx > maxVal) maxVal = pt.rx;
        if (pt.tx > maxVal) maxVal = pt.tx;
    }
    maxVal = maxVal * 1.15; // Give 15% headroom

    const padLeft = 14 * ratio;
    const padRight = 14 * ratio;
    const padTop = 18 * ratio;
    const padBottom = 20 * ratio;
    const plotWidth = width - padLeft - padRight;
    const plotHeight = height - padTop - padBottom;
    const colors = getThemeColors();

    // Draw clean horizontal grid lines with rate markers
    ctx.strokeStyle = colors.gridLine;
    ctx.lineWidth = 1 * ratio;
    const gridLevels = [0.25, 0.5, 0.75, 1.0];
    gridLevels.forEach(lvl => {
        const y = padTop + plotHeight * (1 - lvl);
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(width - padRight, y);
        ctx.stroke();

        ctx.fillStyle = colors.text;
        ctx.font = `${9 * ratio}px monospace`;
        ctx.textAlign = 'left';
        ctx.fillText(formatSpeed(maxVal * lvl), padLeft + 4 * ratio, y - 4 * ratio);
    });

    const step = plotWidth / (history.length - 1);

    // 1. Draw RX Area + Line
    const rxGrad = ctx.createLinearGradient(0, padTop, 0, height - padBottom);
    rxGrad.addColorStop(0, colors.rxFill);
    rxGrad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');

    ctx.beginPath();
    history.forEach((pt, i) => {
        const x = padLeft + i * step;
        const y = padTop + (1 - (pt.rx / maxVal)) * plotHeight;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    });
    ctx.lineTo(padLeft + (history.length - 1) * step, height - padBottom);
    ctx.lineTo(padLeft, height - padBottom);
    ctx.closePath();
    ctx.fillStyle = rxGrad;
    ctx.fill();

    ctx.beginPath();
    history.forEach((pt, i) => {
        const x = padLeft + i * step;
        const y = padTop + (1 - (pt.rx / maxVal)) * plotHeight;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = colors.rx;
    ctx.lineWidth = 2 * ratio;
    ctx.stroke();

    // 2. Draw TX Line
    ctx.beginPath();
    history.forEach((pt, i) => {
        const x = padLeft + i * step;
        const y = padTop + (1 - (pt.tx / maxVal)) * plotHeight;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = colors.tx;
    ctx.lineWidth = 1.8 * ratio;
    ctx.stroke();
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
    if (breakdownElem) breakdownElem.textContent = `${summary.online_nodes} активных / ${summary.disabled_nodes} отключено`;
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
        let statusBadgeClass = 'online';
        let statusLabel = 'Работает';

        if (!node.enabled || node.status === 'disabled') {
            statusBadgeClass = 'disabled';
            statusLabel = 'Отключён';
        } else if (node.status === 'offline') {
            statusBadgeClass = 'offline';
            statusLabel = 'Недоступен';
        }

        const pingDisplay = (node.ping_ms !== null && node.status === 'online')
            ? `${node.ping_ms} ms`
            : '—';

        const pingColor = (node.ping_ms && node.ping_ms < 60) ? 'text-emerald-400' :
                          (node.ping_ms && node.ping_ms < 150) ? 'text-amber-400' : 
                          (node.ping_ms && node.ping_ms >= 150) ? 'text-red-400' : 'text-white/40';

        const toggleBtnLabel = node.enabled ? 'Отключить' : 'Включить';
        const toggleBtnClass = node.enabled ? 'btn-glass text-white/80' : 'btn-white text-black';

        return `
        <div class="glass-panel p-5 sm:p-6 flex flex-col justify-between ${!node.enabled ? 'opacity-65' : ''}" data-id="${node.id}">
            <div>
                <!-- Card Header -->
                <div class="flex items-start justify-between gap-3 mb-4">
                    <div class="flex items-center gap-3">
                        <div class="w-9 h-9 rounded-xl bg-white/[0.05] border border-white/10 flex items-center justify-center shrink-0 shadow-sm">
                            ${renderFlagHtml(node.country_code)}
                        </div>
                        <div>
                            <h3 class="font-unbounded font-bold text-sm sm:text-base text-white tracking-tight leading-snug">${escapeHtml(node.name)}</h3>
                            <span class="text-[11px] font-mono text-white/40">${escapeHtml(node.upstream_host)}:${node.port}</span>
                        </div>
                    </div>
                    <span class="badge-status ${statusBadgeClass}">
                        <span class="pulse-dot"></span>
                        <span>${statusLabel}</span>
                    </span>
                </div>

                <!-- SNI Route Details -->
                <div class="p-3 rounded-2xl bg-black/60 border border-white/10 mb-4 font-mono text-xs space-y-1.5">
                    <div class="flex justify-between items-center">
                        <span class="text-white/40">SNI Host:</span>
                        <span class="text-sky-300 font-bold tracking-tight truncate max-w-[200px]" title="${escapeHtml(node.domain)}">${escapeHtml(node.domain)}</span>
                    </div>
                    <div class="flex justify-between items-center">
                        <span class="text-white/40">Трафик:</span>
                        <span class="text-white/80">${formatBytes(node.total_rx + node.total_tx)}</span>
                    </div>
                </div>

                <!-- Live Metrics Grid -->
                <div class="grid grid-cols-3 gap-2 mb-4">
                    <div class="p-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-center">
                        <div class="text-[9px] uppercase font-bold tracking-wider text-white/40 mb-1">Ping</div>
                        <div class="font-mono font-bold text-xs ${pingColor}">${pingDisplay}</div>
                    </div>
                    <div class="p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/20 text-center">
                        <div class="text-[9px] uppercase font-bold tracking-wider text-sky-300/70 mb-1">RX Вход</div>
                        <div class="font-mono font-bold text-xs text-sky-400">${formatSpeed(node.rx_speed)}</div>
                    </div>
                    <div class="p-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-center">
                        <div class="text-[9px] uppercase font-bold tracking-wider text-white/40 mb-1">TX Исход</div>
                        <div class="font-mono font-bold text-xs text-zinc-300">${formatSpeed(node.tx_speed)}</div>
                    </div>
                </div>

                <!-- Mini Canvas Sparkline -->
                <div class="sparkline-box mb-4" title="График скорости: RX (голубой) и TX (серебристый)">
                    <canvas id="sparkline-${node.id}"></canvas>
                </div>
            </div>

            <!-- Card Actions -->
            <div class="pt-3 border-t border-white/10 flex items-center justify-between gap-2.5">
                <button class="btn-tactile btn-glass px-3 py-2 rounded-xl text-xs font-semibold btn-details flex items-center gap-1.5" data-id="${node.id}">
                    <i data-lucide="info" class="w-3.5 h-3.5 text-white/70"></i>
                    <span>Подробнее</span>
                </button>
                <div class="flex items-center gap-2">
                    <button class="btn-tactile ${toggleBtnClass} px-3 py-2 rounded-xl text-xs font-semibold btn-toggle" data-id="${node.id}">
                        ${toggleBtnLabel}
                    </button>
                    <button class="btn-tactile btn-glass-danger px-3 py-2 rounded-xl text-xs font-semibold btn-delete" data-id="${node.id}" data-name="${escapeHtml(node.name)}">
                        Удалить
                    </button>
                </div>
            </div>
        </div>
        `;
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
    return pct < 60 ? '#34d399' : pct < 85 ? '#fbbf24' : '#f87171';
}

// Generic time-series chart: series = [{key, color, fill}], opts = {max, fmt}
function drawSeriesChart(canvas, history, series, opts = {}) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.width = (canvas.offsetWidth || 300) * ratio;
    const height = canvas.height = (canvas.offsetHeight || 110) * ratio;
    const colors = getThemeColors();
    ctx.clearRect(0, 0, width, height);
    if (!history || history.length < 2) return;

    let maxVal = opts.max;
    if (!maxVal) {
        maxVal = opts.floor || 1024;
        for (const pt of history) for (const s of series) maxVal = Math.max(maxVal, pt[s.key] || 0);
        maxVal *= 1.15;
    }
    const padTop = 6 * ratio, padBottom = 4 * ratio;
    const plotH = height - padTop - padBottom;
    const step = width / (history.length - 1);
    const yOf = v => height - padBottom - Math.min(v / maxVal, 1) * plotH;

    ctx.lineWidth = 1 * ratio;
    ctx.strokeStyle = colors.gridLine;
    ctx.fillStyle = colors.text;
    ctx.font = `${9 * ratio}px monospace`;
    ctx.textAlign = 'right';
    [0.5, 1].forEach(lvl => {
        const y = yOf(maxVal * lvl);
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
        if (opts.fmt) ctx.fillText(opts.fmt(maxVal * lvl), width - 4 * ratio, y + 10 * ratio);
    });

    series.forEach(s => {
        ctx.beginPath();
        history.forEach((pt, i) => {
            const x = i * step, y = yOf(pt[s.key] || 0);
            i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        });
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 1.5 * ratio;
        ctx.stroke();
        if (s.fill) {
            ctx.lineTo(width, height); ctx.lineTo(0, height); ctx.closePath();
            ctx.fillStyle = s.fill;
            ctx.fill();
        }
    });
}

function barHtml(label, pct, right) {
    return `<div>
        <div class="flex justify-between text-[11px] font-mono text-white/60"><span>${label}</span><span>${right}</span></div>
        <div class="sys-bar"><span style="width:${Math.min(pct, 100)}%;background:${usageColor(pct)}"></span></div>
    </div>`;
}

function renderSystem(data) {
    const { info, current: c, history } = data;
    if (!c || c.cpu === undefined) return;
    const colors = getThemeColors();
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };

    set('sysHostname', `${info.hostname} · ${info.kernel}`);
    const infoLine = document.getElementById('sysInfoLine');
    if (infoLine) {
        infoLine.innerHTML = [
            `${escapeHtml(info.cpu_model)} (${info.cpu_cores}C/${info.cpu_threads}T)`,
            `аптайм ${formatUptime(c.uptime)}`,
            `load ${c.load.join(' ')}`,
            `процессов ${c.processes}`,
            `TCP ${c.tcp_established}`,
            c.temp !== null ? `${c.temp}°C` : null,
        ].filter(Boolean).map(x => `<span>${x}</span>`).join('');
    }

    const pct = v => `${Math.round(v)}%`;
    set('sysCpuLegend', `${c.cpu}%`);
    set('sysCpuSub', `load avg ${c.load.join(' / ')}`);
    drawSeriesChart(document.getElementById('sysCpuCanvas'), history,
        [{ key: 'cpu', color: usageColor(c.cpu), fill: usageColor(c.cpu) + '22' }], { max: 100, fmt: pct });

    set('sysMemLegend', `${c.mem_percent}%`);
    set('sysMemSub', `RAM ${formatBytes(c.mem_used)} / ${formatBytes(c.mem_total)} · кеш ${formatBytes(c.mem_cached)} · swap ${formatBytes(c.swap_used)} / ${formatBytes(c.swap_total)}`);
    drawSeriesChart(document.getElementById('sysMemCanvas'), history,
        [{ key: 'mem', color: '#fbbf24', fill: 'rgba(251,191,36,0.12)' }, { key: 'swap', color: '#f87171' }], { max: 100, fmt: pct });

    set('sysNetLegend', `↓${formatSpeed(c.net_rx)} ↑${formatSpeed(c.net_tx)}`);
    const netPeak = Math.max(0, ...history.map(p => Math.max(p.net_rx, p.net_tx)));
    set('sysNetSub', `пик за ${Math.max(1, Math.round(history.length * 2 / 60))} мин: ${formatSpeed(netPeak)}`);
    drawSeriesChart(document.getElementById('sysNetCanvas'), history,
        [{ key: 'net_rx', color: colors.rx, fill: colors.rxFill }, { key: 'net_tx', color: colors.tx }], { fmt: formatSpeed });

    set('sysDiskLegend', `R ${formatSpeed(c.disk_r)} W ${formatSpeed(c.disk_w)}`);
    set('sysDiskSub', `занято ${formatBytes(c.disk_used)} / ${formatBytes(c.disk_total)}`);
    drawSeriesChart(document.getElementById('sysDiskCanvas'), history,
        [{ key: 'disk_r', color: '#34d399', fill: 'rgba(52,211,153,0.12)' }, { key: 'disk_w', color: '#f472b6' }], { fmt: formatSpeed });

    const cores = document.getElementById('sysCoreBars');
    if (cores) cores.innerHTML = c.per_cpu.map((v, i) => barHtml(`C${i}`, v, `${Math.round(v)}%`)).join('');

    const storage = document.getElementById('sysStorageBars');
    if (storage) storage.innerHTML = [
        barHtml('RAM', c.mem_percent, `${formatBytes(c.mem_used)} / ${formatBytes(c.mem_total)}`),
        c.swap_total ? barHtml('Swap', c.swap_percent, `${formatBytes(c.swap_used)} / ${formatBytes(c.swap_total)}`) : '',
        barHtml('Диск /', c.disk_percent, `${formatBytes(c.disk_used)} / ${formatBytes(c.disk_total)}`),
    ].join('');

    const procBody = document.getElementById('sysProcBody');
    if (procBody) procBody.innerHTML = c.top_processes.map(p => `
        <tr class="border-t border-white/[0.05]">
            <td class="py-1 text-white/40">${p.pid}</td>
            <td class="truncate max-w-[10rem]">${escapeHtml(p.name)}</td>
            <td class="text-right text-white/50">${p.threads}</td>
            <td class="text-right" style="color:${usageColor(p.cpu)}">${p.cpu.toFixed(1)}%</td>
            <td class="text-right">${formatBytes(p.mem)}</td>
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
    if (domainText) domainText.textContent = `SNI: ${node.domain}`;

    const upstreamText = document.getElementById('detailsUpstreamText');
    if (upstreamText) upstreamText.textContent = `Target: ${node.upstream_host}:${node.port}`;

    const pingText = document.getElementById('detailsPingText');
    if (pingText) {
        if (node.status === 'online' && node.ping_ms !== null) {
            pingText.textContent = `${node.ping_ms} ms`;
            pingText.className = (node.ping_ms < 60) ? 'font-bold text-emerald-400' :
                                 (node.ping_ms < 150) ? 'font-bold text-amber-400' : 'font-bold text-red-400';
        } else {
            pingText.textContent = node.status === 'disabled' ? 'Отключён' : 'Недоступен';
            pingText.className = 'font-bold text-white/40';
        }
    }

    const badge = document.getElementById('detailsStatusBadge');
    const badgeText = document.getElementById('detailsStatusText');
    if (badge && badgeText) {
        let badgeClass = 'online';
        let label = 'Работает';
        if (!node.enabled || node.status === 'disabled') {
            badgeClass = 'disabled';
            label = 'Отключён';
        } else if (node.status === 'offline') {
            badgeClass = 'offline';
            label = 'Недоступен';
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
            <div class="flex items-center gap-3">
                <span class="w-36 shrink-0 text-white/80 truncate">${escapeHtml(t.ip)}</span>
                <div class="sys-bar flex-1"><span style="width:${100 * t.bytes / maxB}%;background:${getThemeColors().rx}"></span></div>
                <span class="w-32 shrink-0 text-right text-white/60">${formatBytes(t.bytes)} · ${t.sessions} сес.</span>
            </div>`).join('') : '<div class="text-white/40">Нет данных</div>';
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
            tbody.innerHTML = `
                <tr>
                    <td colspan="6" class="py-6 text-center text-white/40">
                        Подключений пока не зафиксировано в Nginx Stream
                    </td>
                </tr>
            `;
        } else {
            tbody.innerHTML = node.recent_sessions.map(s => `
                <tr class="hover:bg-white/[0.04]">
                    <td class="py-2.5 px-3 text-white/70">${escapeHtml(s.time)}</td>
                    <td class="py-2.5 px-3 text-white font-mono font-medium">${escapeHtml(s.client_ip)}</td>
                    <td class="py-2.5 px-3">
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${s.status === '200' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-white/10 text-white/60'}">
                            ${escapeHtml(s.status)}
                        </span>
                    </td>
                    <td class="py-2.5 px-3 text-zinc-300">${formatBytes(s.bytes_sent)}</td>
                    <td class="py-2.5 px-3 text-sky-300">${formatBytes(s.bytes_received)}</td>
                    <td class="py-2.5 px-3 text-right text-white/70">${escapeHtml(s.duration)}</td>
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
    const validThemes = ['dark', 'light', 'red-blue'];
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
    codeElem.textContent = 'Загрузка конфигурации Nginx...';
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
                <div class="p-3.5 rounded-xl bg-black/60 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-white/20 transition-all">
                    <div class="flex items-center gap-3 min-w-0">
                        <div class="w-8 h-8 rounded-lg bg-white/[0.05] border border-white/10 flex items-center justify-center text-white/70 shrink-0">
                            <i data-lucide="file-archive" class="w-4 h-4"></i>
                        </div>
                        <div class="min-w-0">
                            <div class="font-mono font-bold text-xs text-white truncate max-w-[220px] sm:max-w-[290px]" title="${escapeHtml(b.filename)}">
                                ${escapeHtml(b.filename)}
                            </div>
                            <div class="text-[11px] text-white/40 flex items-center gap-2 mt-0.5 truncate">
                                <span>📅 ${escapeHtml(b.created_at)}</span>
                                <span>•</span>
                                <span>💾 ${escapeHtml(b.size_formatted)}</span>
                                <span>•</span>
                                <span>🖥️ ${b.nodes_count} нод</span>
                            </div>
                        </div>
                    </div>
                    <div class="flex items-center gap-1.5 self-end sm:self-auto shrink-0">
                        <button type="button" class="btn-restore-backup btn-tactile px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-1 cursor-pointer" data-filename="${escapeHtml(b.filename)}" title="Откатить и восстановить эту версию">
                            <i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i>
                            <span>Откатить</span>
                        </button>
                        <a href="/api/backups/${encodeURIComponent(b.filename)}/download" class="btn-tactile px-2 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/10 text-white/70 hover:text-white text-xs flex items-center gap-1" title="Скачать архив">
                            <i data-lucide="download" class="w-3.5 h-3.5"></i>
                        </a>
                        <button type="button" class="btn-send-tg-backup btn-tactile px-2 py-1.5 rounded-lg bg-sky-500/10 hover:bg-sky-500/20 text-sky-400 text-xs flex items-center gap-1 cursor-pointer" data-filename="${escapeHtml(b.filename)}" title="Отправить архив в Telegram">
                            <i data-lucide="send" class="w-3.5 h-3.5"></i>
                        </button>
                        <button type="button" class="btn-delete-backup btn-tactile px-2 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs flex items-center gap-1 cursor-pointer" data-filename="${escapeHtml(b.filename)}" title="Удалить архив">
                            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                        </button>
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

function switchSettingsTab(tabName) {
    const tabs = {
        'theme': { btn: 'tabSettingsThemeBtn', pane: 'paneSettingsTheme' },
        'domain': { btn: 'tabSettingsDomainBtn', pane: 'paneSettingsDomain' },
        'backup': { btn: 'tabSettingsBackupBtn', pane: 'paneSettingsBackup' },
        'nginx': { btn: 'tabSettingsNginxBtn', pane: 'paneSettingsNginx' }
    };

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

    if (tabName === 'nginx') {
        loadNginxConfigPreview();
    } else if (tabName === 'domain') {
        loadPanelDomainSettings();
    } else if (tabName === 'backup') {
        loadBackupsAndTelegram();
    }

    if (window.lucide) {
        lucide.createIcons();
    }
}

function openSettingsModal(initialTab = 'theme') {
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
        if (storedTheme && ['dark', 'light', 'red-blue'].includes(storedTheme)) {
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

    // Initial fetch and start interval
    fetchStatus();
    setPollInterval(initialInterval, false);

    // Interval selector buttons
    document.querySelectorAll('.poll-interval-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const ms = parseInt(btn.dataset.interval);
            setPollInterval(ms, true);
            const dot = document.getElementById('pollingPulseDot');
            if (dot) {
                dot.style.transform = 'scale(1.5)';
                setTimeout(() => { dot.style.transform = 'scale(1)'; }, 200);
            }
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
    const tabSettingsThemeBtn = document.getElementById('tabSettingsThemeBtn');
    const tabSettingsDomainBtn = document.getElementById('tabSettingsDomainBtn');
    const tabSettingsBackupBtn = document.getElementById('tabSettingsBackupBtn');
    const tabSettingsNginxBtn = document.getElementById('tabSettingsNginxBtn');

    if (tabSettingsThemeBtn) tabSettingsThemeBtn.addEventListener('click', () => switchSettingsTab('theme'));
    if (tabSettingsDomainBtn) tabSettingsDomainBtn.addEventListener('click', () => switchSettingsTab('domain'));
    if (tabSettingsBackupBtn) tabSettingsBackupBtn.addEventListener('click', () => switchSettingsTab('backup'));
    if (tabSettingsNginxBtn) tabSettingsNginxBtn.addEventListener('click', () => switchSettingsTab('nginx'));

    // Backups & Telegram controls
    const btnCreateBackup = document.getElementById('btnCreateBackup');
    if (btnCreateBackup) {
        btnCreateBackup.addEventListener('click', async () => {
            const chkSendTg = document.getElementById('chkSendTgOnCreate');
            const shouldSendTg = chkSendTg ? chkSendTg.checked : false;

            btnCreateBackup.disabled = true;
            btnCreateBackup.classList.add('opacity-50');
            const originalText = btnCreateBackup.innerHTML;
            btnCreateBackup.innerHTML = '<span>Создание...</span>';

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
                        msg += ' и отправлен в Telegram ✈️';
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
            btnTestTgSettings.innerHTML = '<span>Отправка...</span>';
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
                    showToast(data.message || 'Тестовое сообщение отправлено в Telegram!', 'success');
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

            showToast('Загрузка резервной копии...', 'success');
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
                showToast('Откат конфигурации...', 'success');
                try {
                    const resp = await fetch(`/api/backups/${encodeURIComponent(filename)}/restore`, { method: 'POST' });
                    const data = await resp.json();
                    if (!resp.ok) {
                        showToast(data.detail || 'Ошибка при откате бекапа', 'error');
                    } else {
                        showToast('Конфигурация успешно откачена!', 'success');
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
                showToast('Отправка в Telegram...', 'success');
                try {
                    const resp = await fetch(`/api/backups/${encodeURIComponent(filename)}/send-tg`, { method: 'POST' });
                    const data = await resp.json();
                    if (!resp.ok) {
                        showToast(data.detail || 'Ошибка отправки в Telegram', 'error');
                    } else {
                        showToast('Бекап успешно отправлен в Telegram!', 'success');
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
    document.querySelectorAll('.theme-card').forEach(card => {
        card.addEventListener('click', () => {
            const val = card.dataset.themeVal;
            if (val) {
                setTheme(val, true);
                const themeNames = {
                    'dark': 'Черно-белый (Dark OLED)',
                    'light': 'Белый-черный (Studio Light)',
                    'red-blue': 'Красно-синий (Cyber Bi-Color)'
                };
                showToast(`Тема оформлена: ${themeNames[val] || val}`);
            }
        });
    });

    // Ad-Free ($200) VIP Modal
    const adFreeModal = document.getElementById('adFreeModal');
    const openAdFreeModal = () => {
        if (adFreeModal) {
            adFreeModal.classList.add('active');
            if (window.lucide) lucide.createIcons();
        }
    };
    const closeAdFreeModal = () => {
        if (adFreeModal) adFreeModal.classList.remove('active');
    };

    const btnOpenAdFreeModal = document.getElementById('btnOpenAdFreeModal');
    if (btnOpenAdFreeModal) btnOpenAdFreeModal.addEventListener('click', openAdFreeModal);

    const btnMobileAdFree = document.getElementById('btnMobileAdFree');
    if (btnMobileAdFree) btnMobileAdFree.addEventListener('click', openAdFreeModal);

    const btnSettingsOpenAdFree = document.getElementById('btnSettingsOpenAdFree');
    if (btnSettingsOpenAdFree) {
        btnSettingsOpenAdFree.addEventListener('click', () => {
            closeSettingsModal();
            openAdFreeModal();
        });
    }

    const btnCloseAdFreeModal = document.getElementById('btnCloseAdFreeModal');
    if (btnCloseAdFreeModal) btnCloseAdFreeModal.addEventListener('click', closeAdFreeModal);

    const btnCancelAdFree = document.getElementById('btnCancelAdFree');
    if (btnCancelAdFree) btnCancelAdFree.addEventListener('click', closeAdFreeModal);

    const btnPayAdFree = document.getElementById('btnPayAdFree');
    if (btnPayAdFree) {
        btnPayAdFree.addEventListener('click', () => {
            showToast('Перенаправление в платёжный шлюз... 🎵', 'success');
            setTimeout(closeAdFreeModal, 600);
        });
    }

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
                submitBtn.textContent = 'Проверка...';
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
                    submitBtn.textContent = 'Сохранить и применить';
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
                submitBtn.textContent = 'Проверка Nginx...';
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
                    submitBtn.textContent = 'Сохранить изменения';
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
            btnIssueLetsEncrypt.innerHTML = '<span>Выпуск SSL...</span>';
            showToast('Запрос доверенного сертификата в Let\'s Encrypt...', 'success');

            try {
                const resp = await fetch('/api/settings/panel-domain/issue-cert', { method: 'POST' });
                const data = await resp.json();
                if (!resp.ok) {
                    showToast(data.detail || 'Не удалось получить сертификат Let\'s Encrypt', 'error');
                } else {
                    showToast(data.message || 'Доверенный сертификат Let\'s Encrypt успешно получен!', 'success');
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
                submitBtn.textContent = 'Проверка Nginx...';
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
                    submitBtn.textContent = 'Сохранить и применить';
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
