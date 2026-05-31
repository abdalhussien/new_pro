// --- Initial State & Demo Data Generation ---
const DEFAULT_STATE = {
    settings: {
        defaultDuration: 60,
        alertThreshold: 5, // minutes before session ends to alert
    },
    tables: [],
    reservations: [],
    logs: [],
    notifications: []
};

// Generate Demo Data
function generateDemoData() {
    const types = ['PC', 'PC', 'Console', 'Console', 'VIP', 'Billiards', 'PC', 'Console'];
    const now = new Date();
    
    let demoTables = types.map((type, i) => ({
        id: `t_${i+1}`,
        name: `Table ${i+1}`,
        type: type,
        status: 'available', // 'available', 'occupied', 'reserved', 'maintenance'
        session: null
    }));

    // Make some tables occupied
    demoTables[0].status = 'occupied';
    demoTables[0].session = {
        customerName: 'Ahmed',
        startTime: now.getTime() - (45 * 60 * 1000), // started 45 mins ago
        duration: 60, // 60 mins total
        endTime: now.getTime() + (15 * 60 * 1000), // ends in 15 mins
        isPaused: false,
        pausedTimeRemaining: null
    };

    demoTables[2].status = 'occupied';
    demoTables[2].session = {
        customerName: 'Guest 2',
        startTime: now.getTime() - (10 * 60 * 1000),
        duration: 'open',
        endTime: null,
        isPaused: false
    };

    demoTables[4].status = 'maintenance';
    demoTables[5].status = 'reserved';

    return {
        ...DEFAULT_STATE,
        tables: demoTables,
        logs: [{
            id: 'l_1',
            timestamp: now.getTime() - (60 * 60 * 1000),
            text: 'System Initialized with Demo Data',
            type: 'system'
        }]
    };
}

// --- State Management ---
class AppState {
    constructor() {
        this.loadState();
    }

    loadState() {
        const saved = localStorage.getItem('nexus_pos_state');
        if (saved) {
            this.state = JSON.parse(saved);
        } else {
            this.state = generateDemoData();
            this.saveState();
        }
    }

    saveState() {
        localStorage.setItem('nexus_pos_state', JSON.stringify(this.state));
        this.notifyListeners();
    }

    // Simple observer pattern
    listeners = [];
    subscribe(fn) { this.listeners.push(fn); }
    notifyListeners() { this.listeners.forEach(fn => fn()); }

    // Helpers
    getTable(id) { return this.state.tables.find(t => t.id === id); }
    
    updateTable(id, updates) {
        const idx = this.state.tables.findIndex(t => t.id === id);
        if(idx !== -1) {
            this.state.tables[idx] = { ...this.state.tables[idx], ...updates };
            this.saveState();
        }
    }

    addLog(text, type='info') {
        this.state.logs.unshift({
            id: 'l_' + Date.now(),
            timestamp: Date.now(),
            text, type
        });
        // keep only last 100
        if(this.state.logs.length > 100) this.state.logs.pop();
        this.saveState();
    }

    addNotification(text, type='info') {
        this.state.notifications.unshift({
            id: 'n_' + Date.now(),
            timestamp: Date.now(),
            text, type,
            read: false
        });
        this.saveState();
        ui.showToast(text, type);
    }
}

const stateManager = new AppState();

// --- UI Utilities & Rendering ---
const ui = {
    formatTime(ms) {
        if(ms < 0) return "00:00:00";
        const totalSecs = Math.floor(ms / 1000);
        const h = Math.floor(totalSecs / 3600).toString().padStart(2, '0');
        const m = Math.floor((totalSecs % 3600) / 60).toString().padStart(2, '0');
        const s = (totalSecs % 60).toString().padStart(2, '0');
        return `${h}:${m}:${s}`;
    },
    
    formatDateTime(ms) {
        return new Date(ms).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' });
    },

    showToast(message, type = 'info') {
        const container = document.getElementById('toast-container');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        
        let icon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>`;
        if(type === 'success') icon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>`;
        if(type === 'danger' || type === 'warning') icon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>`;

        toast.innerHTML = `<span class="toast-icon">${icon}</span> <span>${message}</span>`;
        container.appendChild(toast);
        
        setTimeout(() => {
            if(toast.parentElement) toast.remove();
        }, 5000);
    }
};

// --- Main Application logic ---
const app = {
    currentView: 'dashboard',
    activeModals: [],

    init() {
        this.bindEvents();
        this.startTimers();
        stateManager.subscribe(() => this.renderAll());
        this.renderAll();
        
        // Setup initial view based on active nav item
        this.switchView('dashboard');
    },

    bindEvents() {
        // Navigation
        document.querySelectorAll('.nav-item').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
                const targetBtn = e.currentTarget;
                targetBtn.classList.add('active');
                this.switchView(targetBtn.dataset.target);
                
                // close mobile menu if open
                document.getElementById('sidebar').classList.remove('open');
            });
        });

        document.getElementById('mobile-menu-btn').addEventListener('click', () => {
            document.getElementById('sidebar').classList.toggle('open');
        });

        // Notifications
        document.getElementById('notifications-btn').addEventListener('click', () => {
            document.getElementById('notifications-dropdown').classList.toggle('show');
        });
        
        document.getElementById('mark-all-read').addEventListener('click', () => {
            stateManager.state.notifications.forEach(n => n.read = true);
            stateManager.saveState();
        });

        // Modals overlay click to close
        document.getElementById('modal-overlay').addEventListener('click', (e) => {
            if(e.target.id === 'modal-overlay') this.closeAllModals();
        });

        document.querySelectorAll('.close-modal').forEach(btn => {
            btn.addEventListener('click', () => this.closeAllModals());
        });

        // Tables Filter & Search
        document.getElementById('table-search').addEventListener('input', () => this.renderTables());
        document.getElementById('table-filter').addEventListener('change', () => this.renderTables());

        // Session Form
        document.getElementById('session-duration').addEventListener('change', (e) => {
            const customGroup = document.getElementById('custom-duration-group');
            if(e.target.value === 'custom') {
                customGroup.classList.remove('hidden');
                document.getElementById('session-custom-duration').setAttribute('required', 'true');
            } else {
                customGroup.classList.add('hidden');
                document.getElementById('session-custom-duration').removeAttribute('required');
            }
        });

        document.getElementById('session-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleStartSession();
        });

        // Reservation Form
        document.getElementById('reservation-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleSaveReservation();
        });

        // Settings Forms
        document.getElementById('add-table-form').addEventListener('submit', (e) => {
            e.preventDefault();
            const name = document.getElementById('new-table-name').value;
            const type = document.getElementById('new-table-type').value;
            const newTable = {
                id: 't_' + Date.now(),
                name, type, status: 'available', session: null
            };
            stateManager.state.tables.push(newTable);
            stateManager.addLog(`Table ${name} added`, 'settings');
            stateManager.saveState();
            document.getElementById('add-table-form').reset();
        });

        document.getElementById('settings-form').addEventListener('submit', (e) => {
            e.preventDefault();
            stateManager.state.settings.defaultDuration = parseInt(document.getElementById('default-duration').value) || 60;
            stateManager.state.settings.alertThreshold = parseInt(document.getElementById('alert-threshold').value) || 5;
            stateManager.addLog('Settings updated', 'settings');
            stateManager.saveState();
            ui.showToast('Settings Saved', 'success');
        });

        document.getElementById('clear-logs-btn').addEventListener('click', () => {
            if(confirm("Are you sure you want to clear all activity logs?")) {
                stateManager.state.logs = [];
                stateManager.saveState();
            }
        });

        document.getElementById('factory-reset-btn').addEventListener('click', () => {
            if(confirm("WARNING: This will delete ALL data. Proceed?")) {
                localStorage.removeItem('nexus_pos_state');
                location.reload();
            }
        });
        
        document.getElementById('confirm-end-session').addEventListener('click', () => {
            this.confirmEndSession();
        });
    },

    switchView(viewId) {
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
        const view = document.getElementById('view-' + viewId);
        if(view) {
            view.classList.add('active');
            this.currentView = viewId;
        }
    },

    openModal(modalId) {
        document.getElementById('modal-overlay').classList.add('active');
        document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
        document.getElementById(modalId).classList.remove('hidden');
    },

    closeAllModals() {
        document.getElementById('modal-overlay').classList.remove('active');
        document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
    },

    startTimers() {
        // Clock Tick
        setInterval(() => {
            document.getElementById('live-clock').innerText = new Date().toLocaleTimeString();
            this.updateActiveSessions();
        }, 1000);
    },

    updateActiveSessions() {
        const now = Date.now();
        let stateChanged = false;

        stateManager.state.tables.forEach(table => {
            if (table.status === 'occupied' && table.session) {
                // Check if session has a specific end time
                if (table.session.endTime && !table.session.isPaused) {
                    const remaining = table.session.endTime - now;
                    
                    // Threshold Alerts
                    const thresholdMs = stateManager.state.settings.alertThreshold * 60 * 1000;
                    if (remaining > 0 && remaining <= thresholdMs && !table.session.alerted) {
                        stateManager.addNotification(`${table.name} session ends in less than ${stateManager.state.settings.alertThreshold} mins!`, 'warning');
                        table.session.alerted = true;
                        stateChanged = true;
                    }

                    // Auto-end or visual alert when time is up
                    if (remaining <= 0 && !table.session.expired) {
                        stateManager.addNotification(`${table.name} session time is up!`, 'danger');
                        stateManager.addLog(`${table.name} session expired automatically`, 'system');
                        table.session.expired = true;
                        stateChanged = true;
                    }
                }
                
                // Update specific DOM element directly for performance (instead of full re-render)
                const timerEl = document.getElementById(`timer-${table.id}`);
                if (timerEl) {
                    if (table.session.isPaused) {
                        timerEl.innerText = "PAUSED";
                    } else if (table.session.endTime) {
                        const r = table.session.endTime - now;
                        timerEl.innerText = r > 0 ? ui.formatTime(r) : "00:00:00";
                        if(r <= 0) timerEl.style.color = "var(--status-occupied)";
                    } else {
                        // Open session, show elapsed time
                        const elapsed = now - table.session.startTime;
                        timerEl.innerText = ui.formatTime(elapsed);
                    }
                }
            }
        });

        if (stateChanged) stateManager.saveState();
    },

    renderAll() {
        this.renderDashboard();
        this.renderTables();
        this.renderReservations();
        this.renderLogs();
        this.renderSettings();
        this.renderNotifications();
    },

    renderDashboard() {
        const tables = stateManager.state.tables;
        
        const total = tables.length;
        const occupied = tables.filter(t => t.status === 'occupied').length;
        const available = tables.filter(t => t.status === 'available').length;
        const reserved = tables.filter(t => t.status === 'reserved').length;

        document.getElementById('kpi-total').innerText = total;
        document.getElementById('kpi-occupied').innerText = occupied;
        document.getElementById('kpi-available').innerText = available;
        document.getElementById('kpi-reserved').innerText = reserved;

        // Active Sessions List
        const activeList = document.getElementById('dashboard-active-sessions');
        const activeTables = tables.filter(t => t.status === 'occupied');
        if(activeTables.length === 0) {
            activeList.innerHTML = `<p class="text-muted" style="text-align:center; padding: 20px;">No active sessions.</p>`;
        } else {
            activeList.innerHTML = activeTables.map(t => `
                <div class="settings-table-item" style="margin-bottom: 8px;">
                    <div>
                        <strong>${t.name}</strong> <span class="t-type">${t.type}</span>
                        <div class="text-muted" style="font-size:0.8rem; margin-top:4px;">${t.session.customerName || 'Guest'}</div>
                    </div>
                    <div style="text-align:right">
                        <span id="dash-timer-${t.id}" class="timer" style="font-family:monospace; font-size:1.1rem;">${t.session.isPaused ? 'PAUSED' : 'ACTIVE'}</span>
                        <br>
                        <button class="text-btn" onclick="app.switchView('tables')">Manage</button>
                    </div>
                </div>
            `).join('');
        }

        // Upcoming Reservations
        const resList = document.getElementById('dashboard-upcoming-reservations');
        const upcoming = stateManager.state.reservations.filter(r => new Date(r.date + 'T' + r.time).getTime() > Date.now()).slice(0, 5);
        if(upcoming.length === 0) {
            resList.innerHTML = `<p class="text-muted" style="text-align:center; padding: 20px;">No upcoming reservations.</p>`;
        } else {
            resList.innerHTML = upcoming.map(r => {
                const tName = tables.find(t=>t.id === r.tableId)?.name || 'Unknown';
                return `
                <div class="settings-table-item" style="margin-bottom: 8px;">
                    <div>
                        <strong>${r.customerName}</strong> - ${tName}
                        <div class="text-muted" style="font-size:0.8rem; margin-top:4px;">${r.date} ${r.time}</div>
                    </div>
                </div>
            `}).join('');
        }
    },

    renderTables() {
        const container = document.getElementById('tables-container');
        const filterStatus = document.getElementById('table-filter').value;
        const searchQuery = document.getElementById('table-search').value.toLowerCase();

        let filtered = stateManager.state.tables.filter(t => {
            const matchesStatus = filterStatus === 'all' || t.status === filterStatus;
            const searchString = `${t.name} ${t.type} ${t.session?.customerName||''}`.toLowerCase();
            const matchesSearch = searchString.includes(searchQuery);
            return matchesStatus && matchesSearch;
        });

        if (filtered.length === 0) {
            container.innerHTML = `<div style="grid-column: 1/-1; text-align:center; padding: 40px; color: var(--text-muted);">No tables found matching criteria.</div>`;
            return;
        }

        container.innerHTML = filtered.map(t => {
            let actions = '';
            let timerDisplay = '--:--:--';
            
            if (t.status === 'available') {
                actions = `
                    <button class="btn btn-primary" onclick="app.promptStartSession('${t.id}')">Start Session</button>
                    <button class="btn btn-secondary" onclick="app.changeTableStatus('${t.id}', 'maintenance')">Maintenance</button>
                `;
            } else if (t.status === 'occupied') {
                const btnPause = t.session.isPaused 
                    ? `<button class="btn btn-success" onclick="app.togglePauseSession('${t.id}')">Resume</button>`
                    : `<button class="btn btn-secondary" onclick="app.togglePauseSession('${t.id}')">Pause</button>`;
                actions = `
                    ${btnPause}
                    <button class="btn btn-danger" onclick="app.promptCheckout('${t.id}')">End</button>
                `;
                if(t.session.isPaused) timerDisplay = "PAUSED";
                else if(t.session.endTime) {
                    const r = t.session.endTime - Date.now();
                    timerDisplay = r > 0 ? ui.formatTime(r) : "00:00:00";
                } else {
                    timerDisplay = ui.formatTime(Date.now() - t.session.startTime);
                }
            } else if (t.status === 'maintenance') {
                actions = `<button class="btn btn-success" style="grid-column: 1/-1" onclick="app.changeTableStatus('${t.id}', 'available')">Mark Available</button>`;
            } else if (t.status === 'reserved') {
                actions = `
                    <button class="btn btn-primary" onclick="app.promptStartSession('${t.id}')">Start Now</button>
                    <button class="btn btn-secondary" onclick="app.changeTableStatus('${t.id}', 'available')">Cancel Res.</button>
                `;
            }

            return `
                <div class="table-card glass-card status-${t.status}">
                    <div class="t-header">
                        <div class="t-info">
                            <h3>${t.name}</h3>
                            <span class="t-type">${t.type}</span>
                        </div>
                        <div class="t-status-badge">${t.status}</div>
                    </div>
                    <div class="t-body">
                        <div class="timer-display" id="timer-${t.id}">${timerDisplay}</div>
                        <div class="customer-name">${t.session?.customerName || t.nextReservationName || 'No active guest'}</div>
                    </div>
                    <div class="t-actions ${t.status === 'maintenance' ? 'single-btn' : ''}">
                        ${actions}
                    </div>
                </div>
            `;
        }).join('');
    },

    renderReservations() {
        const tbody = document.getElementById('reservations-tbody');
        const res = stateManager.state.reservations;
        
        // update table select options
        const select = document.getElementById('res-table');
        select.innerHTML = stateManager.state.tables.map(t => `<option value="${t.id}">${t.name} (${t.type})</option>`).join('');

        if (res.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color: var(--text-muted)">No reservations found.</td></tr>`;
            return;
        }

        tbody.innerHTML = res.map(r => {
            const table = stateManager.state.tables.find(t=>t.id === r.tableId);
            return `
            <tr>
                <td>${table ? table.name : 'Deleted'}</td>
                <td><strong>${r.customerName}</strong></td>
                <td>${r.date} <br><small class="text-muted">${r.time}</small></td>
                <td>${r.duration} min</td>
                <td>${r.notes || '-'}</td>
                <td class="action-btns">
                    <button class="btn btn-danger" onclick="app.deleteReservation('${r.id}')">Cancel</button>
                </td>
            </tr>
        `}).join('');
    },

    renderLogs() {
        const container = document.getElementById('logs-container');
        if (stateManager.state.logs.length === 0) {
            container.innerHTML = `<p class="text-muted">No activity logs yet.</p>`;
            return;
        }

        container.innerHTML = stateManager.state.logs.map(log => `
            <div class="log-item">
                <div class="log-dot"></div>
                <div class="log-content">
                    <div class="log-time">${ui.formatDateTime(log.timestamp)}</div>
                    <div class="log-text">${log.text}</div>
                </div>
            </div>
        `).join('');
    },

    renderSettings() {
        const tList = document.getElementById('settings-table-list');
        tList.innerHTML = stateManager.state.tables.map(t => `
            <div class="settings-table-item">
                <span><strong>${t.name}</strong> (${t.type}) - <small class="text-muted">${t.status}</small></span>
                <button class="text-btn" style="color:#f87171;" onclick="app.deleteTable('${t.id}')">Remove</button>
            </div>
        `).join('');

        document.getElementById('default-duration').value = stateManager.state.settings.defaultDuration;
        document.getElementById('alert-threshold').value = stateManager.state.settings.alertThreshold;
    },

    renderNotifications() {
        const notifs = stateManager.state.notifications;
        const unreadCount = notifs.filter(n => !n.read).length;
        
        const badge = document.getElementById('notification-badge');
        if(unreadCount > 0) {
            badge.style.display = 'flex';
            badge.innerText = unreadCount > 9 ? '9+' : unreadCount;
        } else {
            badge.style.display = 'none';
        }

        const list = document.getElementById('notifications-list');
        if(notifs.length === 0) {
            list.innerHTML = `<div style="padding: 20px; text-align:center; color: var(--text-muted)">No notifications</div>`;
            return;
        }

        list.innerHTML = notifs.map(n => `
            <div class="notification-item ${!n.read ? 'unread' : ''}">
                <div style="font-size: 0.9rem;">${n.text}</div>
                <div class="notification-time">${ui.formatDateTime(n.timestamp)}</div>
            </div>
        `).join('');
    },

    // --- Action Handlers ---

    changeTableStatus(tableId, newStatus) {
        stateManager.updateTable(tableId, { status: newStatus });
        const tName = stateManager.getTable(tableId).name;
        stateManager.addLog(`Table ${tName} marked as ${newStatus}`, 'action');
    },

    promptStartSession(tableId) {
        const table = stateManager.getTable(tableId);
        document.getElementById('session-table-id').value = tableId;
        document.getElementById('session-modal-title').innerText = `Start Session - ${table.name}`;
        
        // Reset form
        document.getElementById('session-customer').value = '';
        document.getElementById('session-duration').value = stateManager.state.settings.defaultDuration.toString();
        document.getElementById('custom-duration-group').classList.add('hidden');
        document.getElementById('session-custom-duration').removeAttribute('required');

        this.openModal('session-modal');
    },

    handleStartSession() {
        const tableId = document.getElementById('session-table-id').value;
        const customer = document.getElementById('session-customer').value || 'Guest';
        const durSelect = document.getElementById('session-duration').value;
        
        let durationMin = 'open';
        if(durSelect === 'custom') durationMin = parseInt(document.getElementById('session-custom-duration').value);
        else if (durSelect !== 'open') durationMin = parseInt(durSelect);

        const now = Date.now();
        const session = {
            customerName: customer,
            startTime: now,
            duration: durationMin,
            endTime: durationMin === 'open' ? null : now + (durationMin * 60 * 1000),
            isPaused: false,
            pausedTimeRemaining: null,
            expired: false,
            alerted: false
        };

        stateManager.updateTable(tableId, { status: 'occupied', session });
        const tName = stateManager.getTable(tableId).name;
        stateManager.addLog(`Session started on ${tName} for ${customer}`, 'session');
        
        this.closeAllModals();
        ui.showToast(`Session started on ${tName}`, 'success');
    },

    togglePauseSession(tableId) {
        const table = stateManager.getTable(tableId);
        if(!table || !table.session) return;
        
        const now = Date.now();
        let session = { ...table.session };

        if (session.isPaused) {
            // Resume
            session.isPaused = false;
            // Shift endTime and startTime based on pausedTimeRemaining
            if(session.endTime) {
                session.endTime = now + session.pausedTimeRemaining;
            }
            // we should also adjust startTime if it's open, but for simplicity we let it be
            session.pausedTimeRemaining = null;
            stateManager.addLog(`Session on ${table.name} resumed`, 'session');
        } else {
            // Pause
            session.isPaused = true;
            if(session.endTime) {
                session.pausedTimeRemaining = session.endTime - now;
            }
            stateManager.addLog(`Session on ${table.name} paused`, 'session');
        }

        stateManager.updateTable(tableId, { session });
    },

    promptCheckout(tableId) {
        const table = stateManager.getTable(tableId);
        if(!table || !table.session) return;

        this.activeCheckoutTableId = tableId;
        document.getElementById('checkout-table-name').innerText = table.name;
        document.getElementById('checkout-customer').innerText = table.session.customerName;

        let elapsedMs;
        if(table.session.isPaused && table.session.pausedTimeRemaining && table.session.endTime) {
            // Calculate elapsed time from duration and paused remaining
            const totalDuration = table.session.duration * 60 * 1000;
            elapsedMs = totalDuration - table.session.pausedTimeRemaining;
        } else {
            elapsedMs = Date.now() - table.session.startTime;
        }

        document.getElementById('checkout-elapsed').innerText = ui.formatTime(elapsedMs);
        this.openModal('checkout-modal');
    },

    confirmEndSession() {
        const tableId = this.activeCheckoutTableId;
        const table = stateManager.getTable(tableId);
        
        stateManager.updateTable(tableId, { status: 'available', session: null });
        stateManager.addLog(`Session ended on ${table.name}. Check-out complete.`, 'session');
        
        this.closeAllModals();
        ui.showToast(`Session ended successfully`, 'info');
    },

    handleSaveReservation() {
        const tableId = document.getElementById('res-table').value;
        const custName = document.getElementById('res-customer').value;
        const date = document.getElementById('res-date').value;
        const time = document.getElementById('res-time').value;
        const duration = document.getElementById('res-duration').value;
        const notes = document.getElementById('res-notes').value;

        const res = {
            id: 'r_' + Date.now(),
            tableId, customerName: custName, date, time, duration, notes
        };

        stateManager.state.reservations.push(res);
        const tName = stateManager.getTable(tableId).name;
        stateManager.addLog(`Reservation created for ${custName} on ${tName} at ${date} ${time}`, 'reservation');
        
        // if table is currently available and reservation is soon, mark it reserved
        const t = stateManager.getTable(tableId);
        if(t.status === 'available') {
            const resTime = new Date(date + 'T' + time).getTime();
            // If reservation is within next 2 hours, mark table as reserved
            if(resTime - Date.now() < 2 * 60 * 60 * 1000 && resTime > Date.now()) {
                stateManager.updateTable(tableId, { status: 'reserved' });
            }
        }
        
        stateManager.saveState();
        this.closeAllModals();
        ui.showToast('Reservation Saved', 'success');
    },

    deleteReservation(id) {
        if(confirm("Cancel this reservation?")) {
            const res = stateManager.state.reservations.find(r => r.id === id);
            stateManager.state.reservations = stateManager.state.reservations.filter(r => r.id !== id);
            stateManager.addLog(`Reservation for ${res.customerName} cancelled`, 'reservation');
            stateManager.saveState();
        }
    },

    deleteTable(id) {
        const t = stateManager.getTable(id);
        if(t.status === 'occupied') {
            alert("Cannot delete an occupied table! End the session first.");
            return;
        }
        if(confirm(`Remove ${t.name} permanently?`)) {
            stateManager.state.tables = stateManager.state.tables.filter(table => table.id !== id);
            stateManager.addLog(`Table ${t.name} deleted`, 'settings');
            stateManager.saveState();
        }
    }
};

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    app.init();
});
