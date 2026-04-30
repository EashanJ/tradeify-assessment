const rows = document.getElementById("rows");
const statusEl = document.getElementById("status");
const wsBtn = document.getElementById("wsBtn");
const sseBtn = document.getElementById("sseBtn");

const accounts = new Map();
let ws = null;
let sse = null;

function render() {
  const data = Array.from(accounts.values()).sort((a, b) =>
    a.account_id.localeCompare(b.account_id)
  );

  rows.innerHTML = data
    .map((a) => {
      const riskClass = a.risk_status === "OK" ? "ok" : "violated";
      return `<tr>
        <td>${a.account_id}</td>
        <td>${a.position}</td>
        <td>${a.avg_price}</td>
        <td>${a.realized_pnl}</td>
        <td>${a.unrealized_pnl}</td>
        <td>${a.daily_pnl}</td>
        <td>${a.trade_count}</td>
        <td>${a.win_rate}%</td>
        <td class="${riskClass}">${a.risk_status}</td>
        <td>${(a.violations || []).join(", ")}</td>
      </tr>`;
    })
    .join("");
}

function onPayload(payload) {
  accounts.set(payload.account_id, payload);
  render();
}

function resetConnections() {
  if (ws) ws.close();
  if (sse) sse.close();
  ws = null;
  sse = null;
}

function connectWebSocket() {
  resetConnections();
  statusEl.textContent = "Connecting via WebSocket...";
  ws = new WebSocket(`ws://${window.location.host}/ws`);
  ws.onopen = () => (statusEl.textContent = "Live via WebSocket");
  ws.onmessage = (evt) => onPayload(JSON.parse(evt.data));
  ws.onclose = () => (statusEl.textContent = "WebSocket disconnected");
}

function connectSSE() {
  resetConnections();
  statusEl.textContent = "Connecting via SSE...";
  sse = new EventSource(`/events`);
  sse.onopen = () => (statusEl.textContent = "Live via SSE");
  sse.onmessage = (evt) => onPayload(JSON.parse(evt.data));
  sse.onerror = () => (statusEl.textContent = "SSE disconnected");
}

wsBtn.addEventListener("click", connectWebSocket);
sseBtn.addEventListener("click", connectSSE);

connectWebSocket();
