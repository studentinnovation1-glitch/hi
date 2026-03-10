// ── Dual-Line Chart Setup ─────────────────────────────────────────
const ctx = document.getElementById('myChart').getContext('2d');
const chart = new Chart(ctx, {
    type: 'line',
    data: {
        labels: [],
        datasets: [
            {
                label: 'MQ135 – CO₂ / Ammonia',
                data: [],
                borderColor: '#38bdf8',
                backgroundColor: 'rgba(56, 189, 248, 0.08)',
                borderWidth: 2,
                tension: 0.3,
                pointRadius: 3,
                fill: false
            },
            {
                label: 'MQ4 – Methane',
                data: [],
                borderColor: '#f97316',
                backgroundColor: 'rgba(249, 115, 22, 0.08)',
                borderWidth: 2,
                tension: 0.3,
                pointRadius: 3,
                fill: false
            }
        ]
    },
    options: {
        responsive: true,
        animation: { duration: 300 },
        plugins: {
            legend: {
                labels: { color: '#cbd5e1', font: { size: 12 } }
            }
        },
        scales: {
            x: {
                ticks: { color: '#94a3b8', maxTicksLimit: 10 },
                grid:  { color: '#1e3a5f' }
            },
            y: {
                ticks: { color: '#94a3b8' },
                grid:  { color: '#1e3a5f' }
            }
        }
    }
});

// ── Helper: show "–" when value is null / undefined ───────────────
function display(val, decimals = 0) {
    if (val === null || val === undefined) return '–';
    return typeof val === 'number' ? val.toFixed(decimals) : val;
}

// ── Colour preview box ────────────────────────────────────────────
function updateColorBox(r, g, b) {
    const box = document.getElementById('color_box');
    if (r !== null && g !== null && b !== null) {
        box.style.background = `rgb(${r},${g},${b})`;
        box.title = `RGB(${r}, ${g}, ${b})`;
    } else {
        box.style.background = '#475569';
    }
}

// ── Fetch latest sensor data from Flask ──────────────────────────
async function refreshDashboard() {
    try {
        const res  = await fetch('/get_data');
        const data = await res.json();

        // Update stat boxes
        document.getElementById('m135_val').innerText = display(data.mq135);
        document.getElementById('m4_val').innerText   = display(data.mq4);
        document.getElementById('temp_val').innerText = display(data.temp, 1);
        document.getElementById('hum_val').innerText  = display(data.hum,  1);
        document.getElementById('r_val').innerText    = display(data.r);
        document.getElementById('g_val').innerText    = display(data.g);
        document.getElementById('b_val').innerText    = display(data.b);
        document.getElementById('ai_text').innerText  = data.ai_analysis;

        updateColorBox(data.r, data.g, data.b);

        // Push new readings to chart
        const time = new Date().toLocaleTimeString();
        chart.data.labels.push(time);
        chart.data.datasets[0].data.push(data.mq135 ?? null);
        chart.data.datasets[1].data.push(data.mq4   ?? null);

        // Keep only the last 20 data points
        if (chart.data.labels.length > 20) {
            chart.data.labels.shift();
            chart.data.datasets[0].data.shift();
            chart.data.datasets[1].data.shift();
        }
        chart.update();

    } catch (err) {
        console.error("Dashboard refresh failed:", err);
    }
}

// ── Trigger Step 3.5 Flash AI analysis ───────────────────────────
async function triggerAnalysis() {
    const el = document.getElementById('ai_text');
    el.innerText = "⏳ Analysing with Step 3.5 Flash…";
    try {
        const res    = await fetch('/analyze', { method: 'POST' });
        const result = await res.json();
        el.innerText = result.ai_analysis;
    } catch (err) {
        el.innerText = "❌ Could not reach the AI endpoint.";
    }
}

// ── Run immediately, then every 5 seconds ─────────────────────────
refreshDashboard();
setInterval(refreshDashboard, 5000);