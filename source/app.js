/**
 * AegisHub UI Controller & Computer Graphics Renderer
 */
const STORAGE_KEY = 'aegis_hub_state_v1';

const AppState = {
  data: null,
  role: 'resident',
  offlineMode: false,
  offlineQueue: [],
  activeFilter: 'ALL',
  searchQuery: '',
  supplyCategory: 'ALL',
  stepFreeOnly: false,
  selectedShelterId: 'SH-01',
  w12BilingualStress: false,
  rtlMode: false,
  // Computer Graphics Transform State (Part C.3)
  cg: {
    scale: 1.0,
    offsetX: 0,
    offsetY: 0,
    isDragging: false,
    dragStartX: 0,
    dragStartY: 0,
    pulsePhase: 0
  }
};

/* ==========================================================================
   INITIALIZATION & PERSISTENCE (Part C.2)
   ========================================================================== */
function initApp() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      AppState.data = parsed.data;
      AppState.offlineQueue = parsed.offlineQueue || [];
    } catch (e) {
      AppState.data = DisasterEngine.generateSyntheticDataset();
      persistState();
    }
  } else {
    AppState.data = DisasterEngine.generateSyntheticDataset();
    persistState();
  }

  bindEvents();
  renderAll();
  startRadarAnimationLoop();
}

function persistState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({
    data: AppState.data,
    offlineQueue: AppState.offlineQueue
  }));
  updateDiagnosticsStats();
}

/* ==========================================================================
   RENDER PIPELINE
   ========================================================================== */
function renderAll() {
  renderAlerts();
  renderCommunityReports();
  renderShelterTable();
  renderShelterInspector();
  drawShelterCanvas();
  renderChecklist();
  renderHouseholdCard();
  updateDiagnosticsStats();
}

function renderAlerts() {
  const { prioritised, deduplicatedCount } = DisasterEngine.prioritiseAlerts(AppState.data.alerts);
  document.getElementById('stat-dedup-count').textContent = deduplicatedCount;
  document.getElementById('count-all').textContent = prioritised.length;

  // 1. Pinned Top Critical Action Hero (Solves Conflict Hurdle: Zero Alert Fatigue)
  const heroEl = document.getElementById('pinned-critical-banner');
  const topAlert = prioritised[0];

  if (!topAlert) {
    heroEl.innerHTML = `<p><strong>No Active Critical Emergencies.</strong> Review your preparedness checklist below.</p>`;
  } else {
    const actionText = AppState.w12BilingualStress
      ? `${topAlert.requiredAction} / ${topAlert.requiredActionUr} — [PRIORITY ACTION: Follow marked evacuation corridor immediately without collecting non-essential luggage.]`
      : (AppState.rtlMode ? topAlert.requiredActionUr : topAlert.requiredAction);

    const titleText = AppState.rtlMode ? topAlert.titleUr : topAlert.title;

    heroEl.innerHTML = `
      <div class="critical-hero-top">
        <span class="critical-badge">
          <i class="ph-fill ph-siren" aria-hidden="true"></i> #1 REQUIRED ACTION • ${topAlert.severity}
        </span>
        <span class="mono-label">${topAlert.sector} • ${new Date(topAlert.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
      </div>
      <div class="critical-action-text">${actionText}</div>
      <div class="critical-meta">
        <span><strong>Incident:</strong> ${titleText}</span>
        <span><strong>Verified Source:</strong> ${topAlert.source}</span>
      </div>
    `;
  }

  // 2. Filtered Alert Feed
  const filtered = prioritised.filter(a => {
    const matchesSev = AppState.activeFilter === 'ALL' || a.severity === AppState.activeFilter;
    const q = AppState.searchQuery.toLowerCase();
    const matchesQuery = !q || a.title.toLowerCase().includes(q) || a.sector.toLowerCase().includes(q) || a.requiredAction.toLowerCase().includes(q);
    return matchesSev && matchesQuery;
  });

  const listEl = document.getElementById('verified-alerts-list');
  if (filtered.length === 0) {
    listEl.innerHTML = `
      <div class="card">
        <h3>No matching alerts found</h3>
        <p class="muted-text">Try clearing your search filter or resetting severity pills.</p>
        <button class="btn btn-sm btn-outline mt-1" onclick="resetAlertFilters()">Clear Filters</button>
      </div>
    `;
    return;
  }

  listEl.innerHTML = filtered.map(alert => {
    const title = AppState.w12BilingualStress
      ? `${alert.title} | ${alert.titleUr}`
      : (AppState.rtlMode ? alert.titleUr : alert.title);

    const action = AppState.w12BilingualStress
      ? `ACTION FIRST: ${alert.requiredAction} (${alert.requiredActionUr})`
      : (AppState.rtlMode ? alert.requiredActionUr : alert.requiredAction);

    const body = AppState.w12BilingualStress
      ? `${alert.body} ${alert.bodyUr} — Additional detailed guidance issued for multi-agency coordination across residential sectors, transport hubs, and emergency medical triage points.`
      : (AppState.rtlMode ? alert.bodyUr : alert.body);

    const badgeClass = alert.severity === 'CRITICAL' ? 'badge-critical' : (alert.severity === 'WARNING' ? 'badge-warning' : 'badge-info');

    return `
      <article class="alert-card sev-${alert.severity}">
        <div class="card-header-flex" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="badge ${badgeClass}">
            <i class="ph-bold ph-warning" aria-hidden="true"></i> ${alert.severity}
          </span>
          <span class="mono-label">${alert.sector}</span>
        </div>
        <h4 style="margin-top:8px;font-size:1.05rem;">${title}</h4>
        <div class="alert-action-callout">
          <i class="ph-bold ph-arrow-fat-right" aria-hidden="true"></i> ${action}
        </div>
        <p class="muted-text">${body}</p>
        <div class="alert-footer">
          <span><i class="ph-bold ph-shield-check" aria-hidden="true"></i> ${alert.source}</span>
          <span>Issued: ${new Date(alert.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
        </div>
      </article>
    `;
  }).join('');
}

function renderCommunityReports() {
  const container = document.getElementById('community-reports-list');
  const canPromote = AppState.role === 'coordinator';

  container.innerHTML = AppState.data.communityReports.slice(0, 8).map(rep => `
    <div class="community-item">
      <div style="display:flex;justify-content:space-between;font-size:0.76rem;font-weight:700;margin-bottom:4px;">
        <span>${rep.author} • ${rep.sector}</span>
        <span>${rep.time}</span>
      </div>
      <p>${rep.text}</p>
      ${canPromote ? `
        <button class="btn btn-sm btn-outline mt-1" onclick="promoteReportToVerified('${rep.id}')">
          <i class="ph-bold ph-seal-check"></i> Verify &amp; Promote
        </button>
      ` : ''}
    </div>
  `).join('');
}

/* ==========================================================================
   COMPUTER GRAPHICS COMPONENT: 2D CANVAS SHELTER RADAR (Part C.3)
   Uses Affine Transformations: ctx.translate(), ctx.scale(), Vector Primitives
   ========================================================================== */
function drawShelterCanvas() {
  const canvas = document.getElementById('shelter-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;

  // Clear background
  ctx.fillStyle = '#0b1120';
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  // Apply Affine Transformations (Translate to center + Pan + Scale)
  ctx.translate(w / 2 + AppState.cg.offsetX, h / 2 + AppState.cg.offsetY);
  ctx.scale(AppState.cg.scale, AppState.cg.scale);

  // 1. Draw Polar Distance Rings (1km, 3km, 5km scale)
  const radii = [80, 160, 240];
  radii.forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1.2 / AppState.cg.scale;
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = `${11 / AppState.cg.scale}px JetBrains Mono, monospace`;
    ctx.fillText(`${(idx + 1) * 2} km`, 6, -r + 14);
  });

  // 2. Draw Orthogonal Crosshairs
  ctx.beginPath();
  ctx.moveTo(-320, 0); ctx.lineTo(320, 0);
  ctx.moveTo(0, -220); ctx.lineTo(0, 220);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
  ctx.stroke();

  // 3. Draw Simulated Flood Hazard Polygon (Nullah Lai Basin)
  ctx.beginPath();
  ctx.arc(-40, 65, 58, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(220, 38, 38, 0.22)';
  ctx.fill();
  ctx.strokeStyle = '#ef4444';
  ctx.setLineDash([5, 4]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#fca5a5';
  ctx.font = `bold ${11 / AppState.cg.scale}px Inter, sans-serif`;
  ctx.fillText('FLOOD HAZARD ZONE', -92, 68);

  // 4. Draw User Origin Pin (Center 0,0)
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#38bdf8';
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#e0f2fe';
  ctx.fillText('YOU', 10, 4);

  // 5. Render Shelter Nodes
  const visibleShelters = AppState.data.shelters.filter(s => !AppState.stepFreeOnly || s.stepFree);
  visibleShelters.forEach(sh => {
    const isSelected = sh.id === AppState.selectedShelterId;
    const color = sh.status === 'OPEN' ? '#10b981' : (sh.status === 'LIMITED' ? '#f59e0b' : '#ef4444');

    // Selection Halo
    if (isSelected) {
      ctx.beginPath();
      ctx.arc(sh.x, sh.y, 18 + Math.sin(AppState.cg.pulsePhase) * 3, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5 / AppState.cg.scale;
      ctx.stroke();
    }

    // Shelter Node Circle
    ctx.beginPath();
    ctx.arc(sh.x, sh.y, 11, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Accessible Wheelchair Symbol Indicator
    if (sh.stepFree) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${10 / AppState.cg.scale}px sans-serif`;
      ctx.fillText('♿', sh.x - 5, sh.y + 4);
    }

    // Label
    ctx.fillStyle = '#f8fafc';
    ctx.font = `600 ${11 / AppState.cg.scale}px Inter, sans-serif`;
    ctx.fillText(`${sh.id} (${sh.distanceKm}km)`, sh.x + 14, sh.y + 4);
  });

  ctx.restore();
}

function startRadarAnimationLoop() {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReducedMotion) return;

  function step() {
    AppState.cg.pulsePhase += 0.08;
    const panel = document.getElementById('panel-shelters');
    if (panel && !panel.classList.contains('hidden')) {
      drawShelterCanvas();
    }
    requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

function renderShelterTable() {
  const tbody = document.getElementById('shelter-table-body');
  const shelters = AppState.data.shelters.filter(s => !AppState.stepFreeOnly || s.stepFree);

  tbody.innerHTML = shelters.map(sh => {
    const badgeClass = sh.status === 'OPEN' ? 'badge-success' : (sh.status === 'LIMITED' ? 'badge-warning' : 'badge-critical');
    return `
      <tr>
        <td><strong>${sh.id}</strong></td>
        <td>${sh.name}<br><small class="muted-text">${sh.sector}</small></td>
        <td>${sh.distanceKm} km</td>
        <td>${sh.occupied} / ${sh.capacity}</td>
        <td>${sh.stepFree ? '<span class="badge badge-info">Step-Free ♿</span>' : 'Stairs Only'}</td>
        <td><span class="badge ${badgeClass}">${sh.status}</span></td>
        <td>
          <button class="btn btn-sm btn-outline" onclick="selectShelter('${sh.id}')">Inspect</button>
        </td>
      </tr>
    `;
  }).join('');
}

function renderShelterInspector() {
  const sh = AppState.data.shelters.find(s => s.id === AppState.selectedShelterId) || AppState.data.shelters[0];
  const el = document.getElementById('shelter-detail-content');
  if (!sh) return;

  el.innerHTML = `
    <div style="margin-top:10px;">
      <span class="badge badge-info">${sh.id} • ${sh.sector}</span>
      <h4 style="font-size:1.15rem;margin:8px 0;">${sh.name}</h4>
      <p><strong>Status:</strong> ${sh.status} (${sh.occupied}/${sh.capacity} beds occupied)</p>
      <p><strong>Distance:</strong> ${sh.distanceKm} km from current sector</p>
      <p style="margin-top:8px;"><strong>Accessibility &amp; Facilities:</strong><br>${sh.amenities}</p>
      <button class="btn btn-primary mt-1" onclick="assignShelterToCard('${sh.id}')">
        <i class="ph-bold ph-identification-card"></i> Save as My Primary Shelter
      </button>
    </div>
  `;
}

/* ==========================================================================
   PREPAREDNESS CHECKLIST & HOUSEHOLD CARD
   ========================================================================== */
function renderChecklist() {
  const items = AppState.data.checklist;
  const checkedCount = items.filter(i => i.checked).length;
  const pct = Math.round((checkedCount / items.length) * 100);

  document.getElementById('readiness-percent').textContent = `${pct}% (${checkedCount}/${items.length})`;
  document.getElementById('readiness-fill').style.width = `${pct}%`;
  document.getElementById('readiness-bar').setAttribute('aria-valuenow', pct);

  const visible = items.filter(i => AppState.supplyCategory === 'ALL' || i.category === AppState.supplyCategory);
  const grid = document.getElementById('checklist-grid');

  grid.innerHTML = visible.map(item => `
    <label class="check-item ${item.checked ? 'checked' : ''}">
      <input type="checkbox" ${item.checked ? 'checked' : ''} onchange="toggleChecklistItem('${item.id}')" />
      <div>
        <span class="badge badge-info" style="margin-bottom:4px;">${item.category}</span>
        <div style="font-weight:500;font-size:0.9rem;">${item.label}</div>
      </div>
    </label>
  `).join('');
}

function renderHouseholdCard() {
  const plan = AppState.data.householdPlan;
  document.getElementById('hh-name').value = plan.name;
  document.getElementById('hh-meeting').value = plan.meetingPoint;
  document.getElementById('hh-ice').value = plan.iceContact;
  document.getElementById('hh-medical').value = plan.medicalNotes;

  document.getElementById('card-display-name').textContent = plan.name;
  document.getElementById('card-display-meeting').textContent = plan.meetingPoint;
  document.getElementById('card-display-ice').textContent = plan.iceContact;
  document.getElementById('card-display-medical').textContent = plan.medicalNotes;
  document.getElementById('card-display-shelter').textContent = plan.assignedShelter;
  document.getElementById('card-timestamp').textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function updateDiagnosticsStats() {
  const d = AppState.data;
  const total = d.alerts.length + d.communityReports.length + d.shelters.length + d.checklist.length;
  document.getElementById('stat-total-records').textContent = total;
  document.getElementById('stat-queue-count').textContent = AppState.offlineQueue.length;
}

/* ==========================================================================
   INTERACTIVE ACTIONS & ERROR RECOVERY PATHS (5+ Recovery States)
   ========================================================================== */
function showToast(message, actionLabel = null, actionCallback = null) {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `<span>${message}</span>`;

  if (actionLabel && actionCallback) {
    const btn = document.createElement('button');
    btn.className = 'btn btn-sm btn-primary';
    btn.textContent = actionLabel;
    btn.onclick = () => {
      actionCallback();
      toast.remove();
    };
    toast.appendChild(btn);
  }

  container.appendChild(toast);
  setTimeout(() => toast.remove(), 5000);
}

window.toggleChecklistItem = function(id) {
  const item = AppState.data.checklist.find(i => i.id === id);
  if (item) {
    item.checked = !item.checked;
    persistState();
    renderChecklist();
  }
};

window.selectShelter = function(id) {
  AppState.selectedShelterId = id;
  renderShelterInspector();
  drawShelterCanvas();
};

window.assignShelterToCard = function(id) {
  const sh = AppState.data.shelters.find(s => s.id === id);
  if (sh) {
    AppState.data.householdPlan.assignedShelter = `${sh.id}: ${sh.name} (${sh.stepFree ? 'Step-Free' : 'Stairs'})`;
    persistState();
    renderHouseholdCard();
    showToast(`Saved ${sh.id} to Offline Emergency Card.`);
  }
};

window.promoteReportToVerified = function(repId) {
  const idx = AppState.data.communityReports.findIndex(r => r.id === repId);
  if (idx === -1) return;
  const rep = AppState.data.communityReports[idx];

  AppState.data.alerts.unshift({
    id: `ALT-VER-${Date.now()}`,
    title: `Verified Field Report — ${rep.sector}`,
    titleUr: `تصدیق شدہ رپورٹ — ${rep.sector}`,
    severity: 'WARNING',
    requiredAction: `Exercise caution in ${rep.sector}: ${rep.text}`,
    requiredActionUr: `${rep.sector} میں احتیاط کریں: ${rep.text}`,
    body: `Promoted and verified by Emergency Coordinator from ${rep.author}.`,
    bodyUr: `ایمرجنسی کوآرڈینیٹر کی جانب سے تصدیق شدہ۔`,
    sector: rep.sector,
    source: 'Emergency Coordinator (Verified)',
    timestamp: Date.now(),
    expiresAt: Date.now() + 8 * 3600000
  });

  AppState.data.communityReports.splice(idx, 1);
  persistState();
  renderAll();
  showToast('Community report verified and promoted to Official Feed.');
};

window.resetAlertFilters = function() {
  AppState.activeFilter = 'ALL';
  AppState.searchQuery = '';
  document.getElementById('alert-search').value = '';
  document.querySelectorAll('#panel-alerts .pill').forEach(p => p.classList.toggle('active', p.dataset.filter === 'ALL'));
  renderAlerts();
};

/* ==========================================================================
   EVENT LISTENERS
   ========================================================================== */
function bindEvents() {
  // Tab Navigation
  document.querySelectorAll('.nav-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.nav-tab').forEach(t => {
        t.classList.remove('active');
        t.setAttribute('aria-selected', 'false');
      });
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.add('hidden'));

      tab.classList.add('active');
      tab.setAttribute('aria-selected', 'true');
      const target = document.getElementById(tab.getAttribute('aria-controls'));
      target.classList.remove('hidden');
      if (tab.id === 'tab-shelters') drawShelterCanvas();
    });
  });

  // Role Switcher (3 Roles)
  document.getElementById('role-select').addEventListener('change', (e) => {
    AppState.role = e.target.value;
    const coordPanel = document.getElementById('coordinator-panel');
    coordPanel.classList.toggle('hidden', AppState.role !== 'coordinator');

    if (AppState.role === 'accessibility') {
      document.documentElement.classList.add('large-text');
      document.body.classList.add('high-contrast');
      showToast('Accessibility Profile Activated: Large Text + High Contrast enabled.');
    }
    renderCommunityReports();
  });

  // Offline / Slow 3G Simulator (Constraint Card E1)
  document.getElementById('btn-offline-toggle').addEventListener('click', (e) => {
    AppState.offlineMode = !AppState.offlineMode;
    const btn = e.currentTarget;
    btn.setAttribute('aria-pressed', AppState.offlineMode);
    document.getElementById('network-status-text').textContent = AppState.offlineMode ? 'Offline (Cached)' : 'Online';

    if (!AppState.offlineMode && AppState.offlineQueue.length > 0) {
      const count = AppState.offlineQueue.length;
      AppState.data.communityReports.unshift(...AppState.offlineQueue);
      AppState.offlineQueue = [];
      persistState();
      renderCommunityReports();
      showToast(`Back online! Synced ${count} queued offline report(s).`);
    } else if (AppState.offlineMode) {
      showToast('Offline Mode active: Serving cached alerts & queuing new submissions.');
    }
  });

  // High Contrast & Large Text & RTL Toggles (Constraint Cards D4 & D6)
  document.getElementById('btn-contrast-toggle').addEventListener('click', (e) => {
    const active = document.body.classList.toggle('high-contrast');
    e.currentTarget.setAttribute('aria-pressed', active);
  });

  document.getElementById('btn-textsize-toggle').addEventListener('click', (e) => {
    const active = document.documentElement.classList.toggle('large-text');
    e.currentTarget.setAttribute('aria-pressed', active);
  });

  document.getElementById('btn-rtl-toggle').addEventListener('click', (e) => {
    AppState.rtlMode = !AppState.rtlMode;
    document.documentElement.setAttribute('dir', AppState.rtlMode ? 'rtl' : 'ltr');
    e.currentTarget.setAttribute('aria-pressed', AppState.rtlMode);
    renderAlerts();
  });

  // Week 12 Change Request Stress Toggle (3x Longer Bilingual Alert Text)
  document.getElementById('btn-w12-stress').addEventListener('click', (e) => {
    AppState.w12BilingualStress = !AppState.w12BilingualStress;
    e.currentTarget.setAttribute('aria-pressed', AppState.w12BilingualStress);
    renderAlerts();
    showToast(AppState.w12BilingualStress ? 'Week 12 Stress Active: 3x Bilingual Alert Text rendered.' : 'Standard Alert Length restored.');
  });

  // Error Recovery Simulation (Feed Failure + Retry)
  document.getElementById('btn-simulate-error').addEventListener('click', () => {
    const box = document.getElementById('alerts-state-box');
    box.classList.remove('hidden');
    box.innerHTML = `
      <strong><i class="ph-bold ph-wifi-slash"></i> Error 503: Upstream Telemetry Feed Timeout</strong>
      <p style="margin:6px 0;">Live agency stream interrupted. Displaying last verified offline snapshot.</p>
      <button class="btn btn-sm btn-primary" id="btn-recover-feed">Retry Connection Now</button>
    `;
    document.getElementById('btn-recover-feed').onclick = () => {
      box.classList.add('hidden');
      showToast('Telemetry feed reconnected and verified.');
    };
  });

  // Coordinator New Alert Form (with Undo Support)
  document.getElementById('form-new-alert').addEventListener('submit', (e) => {
    e.preventDefault();
    const newAlert = {
      id: `ALT-${Date.now()}`,
      title: DisasterEngine.sanitizeText(document.getElementById('alert-title').value),
      titleUr: DisasterEngine.sanitizeText(document.getElementById('alert-title').value),
      severity: document.getElementById('alert-severity').value,
      requiredAction: DisasterEngine.sanitizeText(document.getElementById('alert-action').value),
      requiredActionUr: DisasterEngine.sanitizeText(document.getElementById('alert-action').value),
      body: DisasterEngine.sanitizeText(document.getElementById('alert-body').value || 'Issued via Coordinator Console.'),
      bodyUr: '',
      sector: 'Coordinator Dispatch',
      source: 'Emergency Coordinator (Verified)',
      timestamp: Date.now(),
      expiresAt: Date.now() + 12 * 3600000
    };

    AppState.data.alerts.unshift(newAlert);
    persistState();
    renderAlerts();
    e.target.reset();

    showToast('Verified alert broadcast live.', 'Undo Broadcast', () => {
      AppState.data.alerts = AppState.data.alerts.filter(a => a.id !== newAlert.id);
      persistState();
      renderAlerts();
    });
  });

  // Community Report Form (Queues when Offline - Card E1)
  document.getElementById('form-community-report').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('comm-text');
    const cleanText = DisasterEngine.sanitizeText(input.value);
    if (!cleanText) return;

    const report = {
      id: `CR-${Date.now()}`,
      text: cleanText,
      sector: 'Local Sector',
      time: 'Just now',
      author: 'You (Resident)'
    };

    if (AppState.offlineMode) {
      AppState.offlineQueue.push(report);
      persistState();
      showToast('Offline: Report saved to sync queue and will upload automatically when online.');
    } else {
      AppState.data.communityReports.unshift(report);
      persistState();
      renderCommunityReports();
      showToast('Community report posted as Unverified.');
    }
    input.value = '';
  });

  // Search & Severity Pills
  document.getElementById('alert-search').addEventListener('input', (e) => {
    AppState.searchQuery = e.target.value;
    renderAlerts();
  });

  document.querySelectorAll('#panel-alerts .pill').forEach(pill => {
    pill.addEventListener('click', () => {
      document.querySelectorAll('#panel-alerts .pill').forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      AppState.activeFilter = pill.dataset.filter;
      renderAlerts();
    });
  });

  // Computer Graphics Canvas Zoom/Pan & Hit Detection
  const canvas = document.getElementById('shelter-canvas');
  document.getElementById('cg-zoom-in').addEventListener('click', () => {
    AppState.cg.scale = Math.min(2.2, +(AppState.cg.scale + 0.2).toFixed(1));
    document.getElementById('cg-zoom-label').textContent = `${Math.round(AppState.cg.scale * 100)}%`;
    drawShelterCanvas();
  });

  document.getElementById('cg-zoom-out').addEventListener('click', () => {
    AppState.cg.scale = Math.max(0.6, +(AppState.cg.scale - 0.2).toFixed(1));
    document.getElementById('cg-zoom-label').textContent = `${Math.round(AppState.cg.scale * 100)}%`;
    drawShelterCanvas();
  });

  document.getElementById('cg-reset').addEventListener('click', () => {
    AppState.cg.scale = 1.0;
    AppState.cg.offsetX = 0;
    AppState.cg.offsetY = 0;
    document.getElementById('cg-zoom-label').textContent = '100%';
    drawShelterCanvas();
  });

  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const clickX = ((e.clientX - rect.left) * scaleX - canvas.width / 2 - AppState.cg.offsetX) / AppState.cg.scale;
    const clickY = ((e.clientY - rect.top) * scaleY - canvas.height / 2 - AppState.cg.offsetY) / AppState.cg.scale;

    for (const sh of AppState.data.shelters) {
      const dist = Math.hypot(clickX - sh.x, clickY - sh.y);
      if (dist <= 18) {
        selectShelter(sh.id);
        break;
      }
    }
  });

  document.getElementById('filter-step-free').addEventListener('change', (e) => {
    AppState.stepFreeOnly = e.target.checked;
    renderShelterTable();
    drawShelterCanvas();
  });

  // Checklist Category Filter & Reset
  document.querySelectorAll('#supply-cat-pills .pill').forEach(pill => {
    pill.addEventListener('click', () => {
      document.querySelectorAll('#supply-cat-pills .pill').forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      AppState.supplyCategory = pill.dataset.cat;
      renderChecklist();
    });
  });

  document.getElementById('btn-reset-checklist').addEventListener('click', () => {
    AppState.data.checklist.forEach(i => i.checked = false);
    persistState();
    renderChecklist();
    showToast('Checklist progress cleared.');
  });

  // Household Plan Save
  document.getElementById('form-household-plan').addEventListener('submit', (e) => {
    e.preventDefault();
    AppState.data.householdPlan.name = DisasterEngine.sanitizeText(document.getElementById('hh-name').value);
    AppState.data.householdPlan.meetingPoint = DisasterEngine.sanitizeText(document.getElementById('hh-meeting').value);
    AppState.data.householdPlan.iceContact = DisasterEngine.sanitizeText(document.getElementById('hh-ice').value);
    AppState.data.householdPlan.medicalNotes = DisasterEngine.sanitizeText(document.getElementById('hh-medical').value);
    persistState();
    renderHouseholdCard();
    showToast('Household emergency plan saved offline.');
  });

  // Run 12 Automated Tests (Part C.4)
  document.getElementById('btn-run-tests').addEventListener('click', () => {
    const results = DisasterEngine.runAutomatedTestSuite();
    const passed = results.filter(r => r.passed).length;
    document.getElementById('stat-tests-passed').textContent = `${passed} / ${results.length}`;

    document.getElementById('test-results-list').innerHTML = results.map(t => `
      <div class="test-row">
        <span><strong>${t.passed ? '✅ PASS' : '❌ FAIL'}</strong> — ${t.name}</span>
        <span class="muted-text">${t.detail}</span>
      </div>
    `).join('');
  });

  // Test Malformed Batch Import Recovery (Card E2)
  document.getElementById('btn-test-malformed').addEventListener('click', () => {
    const sampleDirtyBatch = [
      { title: 'Dam Spillway Controlled Release', severity: 'WARNING', requiredAction: 'Keep 50m clear of riverbank.' },
      { title: '', severity: 'UNKNOWN', requiredAction: '' }, // Malformed
      { badField: 123 } // Malformed
    ];
    const { accepted, errors } = DisasterEngine.importAlertBatch(sampleDirtyBatch);
    AppState.data.alerts.unshift(...accepted);
    persistState();
    renderAlerts();
    showToast(`Recovered ${accepted.length} valid alert(s) and isolated ${errors.length} malformed record(s).`);
  });

  // Factory Reset Dataset
  document.getElementById('btn-factory-reset').addEventListener('click', () => {
    localStorage.removeItem(STORAGE_KEY);
    AppState.data = DisasterEngine.generateSyntheticDataset();
    AppState.offlineQueue = [];
    persistState();
    renderAll();
    showToast('Regenerated fresh 110+ synthetic dataset.');
  });
}

document.addEventListener('DOMContentLoaded', initApp);
// v1.6: Pinned #1 CRITICAL required action hero above primary navigation

// v1.7: Separated verified agency alerts from unverified community reports

// v1.8: Added inverse-scale labels and wheelchair glyphs to 2D Canvas radar

// v2.0: Persisted outbound offlineQueue inside localStorage across reloads

// v1.6: Pinned #1 CRITICAL required action hero above primary navigation

// v1.7: Separated verified agency alerts from unverified community reports

// v1.8: Added inverse-scale labels and wheelchair glyphs to 2D Canvas radar

// v2.0: Persisted outbound offlineQueue inside localStorage across reloads

// v2.4: Extended coordinator broadcast undo toast duration to 5000ms
