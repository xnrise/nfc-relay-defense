const simulateBtn = document.getElementById('simulate-btn');
const nfcWaves = document.getElementById('nfc-waves');
const logList = document.getElementById('log-list');
const runningLogList = document.getElementById('running-log-list');
const attackViz = document.getElementById('attack-viz');

// Statistics tracking
let stats = {
    total: 0,
    approved: 0,
    stepup: 0,
    declined: 0,
    totalRTT: 0,
    transactions: []
};

// Settings
let soundEnabled = true;
let currentScenario = 'random';
let autoSimulating = false;
let autoSimulateInterval = null;

// Audio Context for sound effects
const audioContext = new (window.AudioContext || window.webkitAudioContext)();

function playSound(type) {
    if (!soundEnabled) return;

    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    if (type === 'approved') {
        oscillator.frequency.value = 800;
        gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.3);
    } else if (type === 'stepup') {
        oscillator.frequency.value = 600;
        gainNode.gain.setValueAtTime(0.2, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.2);
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.2);
    } else if (type === 'declined') {
        oscillator.frequency.value = 200;
        gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.5);
    }
}

// Scenario preset buttons
document.querySelectorAll('.btn-preset').forEach(btn => {
    btn.addEventListener('click', (e) => {
        e.preventDefault();
        currentScenario = btn.dataset.scenario;
        simulateTransaction();
    });
});

// Main simulate button
simulateBtn.addEventListener('click', () => {
    currentScenario = 'random';
    simulateTransaction();
});

// Auto-simulation toggle
const autoSimulateBtn = document.getElementById('auto-simulate-btn');
autoSimulateBtn.addEventListener('click', () => {
    autoSimulating = !autoSimulating;

    if (autoSimulating) {
        autoSimulateBtn.classList.add('active');
        autoSimulateBtn.querySelector('.btn-text').textContent = '⏸ Stop Auto-Simulation';
        simulateBtn.disabled = true;

        currentScenario = 'weighted_random';
        simulateTransaction();
        autoSimulateInterval = setInterval(() => {
            if (autoSimulating) {
                currentScenario = 'weighted_random';
                simulateTransaction();
            }
        }, 3000);
    } else {
        autoSimulateBtn.classList.remove('active');
        autoSimulateBtn.querySelector('.btn-text').textContent = '▶ Start Auto-Simulation';
        simulateBtn.disabled = false;

        if (autoSimulateInterval) {
            clearInterval(autoSimulateInterval);
            autoSimulateInterval = null;
        }
    }
});

async function simulateTransaction() {
    simulateBtn.disabled = true;
    simulateBtn.querySelector('.btn-text').textContent = 'Scanning...';
    nfcWaves.classList.add('active');

    addRunningLog('info', 'NFC field detected');
    addRunningLog('info', 'Reading device signature...');

    try {
        setTimeout(() => addRunningLog('info', 'Sending to fraud detection model...'), 300);

        const response = await fetch('/api/simulate', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                device_id: 'dev_12345',
                scenario: currentScenario
            })
        });

        const data = await response.json();

        addRunningLog('info', `Model inference complete (${(data.fraud_probability * 100).toFixed(1)}% risk)`);
        addRunningLog('info', `RTT: ${data.rtt_ms}ms`);

        if (data.status === 'STEP_UP') {
            addRunningLog('warning', `STEP_UP detected - Prompting biometric verification`);
            playSound('stepup');

            const biometricResult = await showBiometricPrompt();

            if (biometricResult) {
                data.status = 'APPROVED';
                data.reason = 'Biometric Verified';
                addRunningLog('success', `Biometric verification successful - Transaction APPROVED`);
                playSound('approved');
            } else {
                data.status = 'DECLINED';
                data.reason = 'Biometric Verification Failed';
                addRunningLog('error', `Biometric verification failed - Transaction DECLINED`);
                playSound('declined');
            }
        } else if (data.status === 'APPROVED') {
            addRunningLog('success', `Transaction APPROVED - $${data.amount.toFixed(2)} (Fast RTT)`);
            playSound('approved');
        } else {
            addRunningLog('error', `Transaction DECLINED - ${data.reason}`);
            playSound('declined');
            showAttackVisualization(data);
        }

        updateStatistics(data);

        setTimeout(() => {
            addLogItem(data);
            addRunningLog('info', '---');
            resetUI();
        }, 1000);

    } catch (error) {
        console.error('Error:', error);
        addRunningLog('error', 'Simulation failed!');
        resetUI();
    }
}

function updateStatistics(data) {
    stats.total++;
    stats.totalRTT += data.rtt_ms;
    stats.transactions.push(data);

    if (data.status === 'APPROVED') {
        stats.approved++;
    } else if (data.status === 'STEP_UP') {
        stats.stepup++;
    } else {
        stats.declined++;
    }

    animateValue('stat-approved', stats.approved);
    animateValue('stat-stepup', stats.stepup);
    animateValue('stat-declined', stats.declined);

    const avgRTT = (stats.totalRTT / stats.total).toFixed(1);
    document.getElementById('stat-avg-rtt').textContent = `${avgRTT}ms`;

    const successRate = ((stats.approved / stats.total) * 100).toFixed(1);
    document.getElementById('success-rate-text').textContent = `${successRate}%`;
    document.getElementById('success-rate-fill').style.width = `${successRate}%`;
}

function animateValue(id, value) {
    const element = document.getElementById(id);
    const current = parseInt(element.textContent) || 0;

    if (current === value) return;

    const duration = 500;
    const steps = 20;
    const increment = (value - current) / steps;
    let step = 0;

    const timer = setInterval(() => {
        step++;
        const newValue = Math.round(current + (increment * step));
        element.textContent = newValue;

        if (step >= steps) {
            element.textContent = value;
            clearInterval(timer);
        }
    }, duration / steps);
}

function showAttackVisualization(data) {
    if (data.status !== 'DECLINED') return;

    attackViz.style.display = 'block';
    document.getElementById('attack-distance').textContent = `${data.location_distance_km} km`;
    document.getElementById('attack-rtt').textContent = `${data.rtt_ms} ms`;

    setTimeout(() => {
        attackViz.style.display = 'none';
    }, 5000);
}

function resetUI() {
    if (!autoSimulating) {
        simulateBtn.disabled = false;
    }
    simulateBtn.querySelector('.btn-text').textContent = 'Simulate NFC Tap';
    nfcWaves.classList.remove('active');
}

function addLogItem(data) {
    const emptyState = logList.querySelector('.empty-state');
    if (emptyState) {
        emptyState.remove();
    }

    const item = document.createElement('div');
    item.className = `log-item ${data.status.toLowerCase()}`;

    const statusClass = data.status.toLowerCase();

    item.innerHTML = `
        <div class="log-header">
            <span class="amount">$${data.amount.toFixed(2)}</span>
            <span class="status ${statusClass}">${data.status.replace('_', ' ')}</span>
        </div>
        <div class="log-details">
            <div>Risk: ${(data.fraud_probability * 100).toFixed(1)}%</div>
            <div>RTT: ${data.rtt_ms}ms</div>
            <div>Dist: ${data.location_distance_km}km</div>
            <div>Trust: ${data.device_trust_score}</div>
        </div>
    `;

    logList.prepend(item);
}

function addRunningLog(level, message) {
    const emptyState = runningLogList.querySelector('.empty-state');
    if (emptyState) {
        emptyState.remove();
    }

    const item = document.createElement('div');
    item.className = 'running-log-item';

    const timestamp = new Date().toLocaleTimeString();

    item.innerHTML = `
        <span class="timestamp">[${timestamp}]</span>
        <span class="level ${level}">[${level.toUpperCase()}]</span>
        <span class="message">${message}</span>
    `;

    runningLogList.prepend(item);

    while (runningLogList.children.length > 50) {
        runningLogList.removeChild(runningLogList.lastChild);
    }
}

function showBiometricPrompt() {
    return new Promise((resolve) => {
        const modal = document.getElementById('biometric-modal');
        const scanStatus = document.getElementById('scan-status');

        modal.classList.add('active');
        scanStatus.textContent = 'Place finger on sensor...';

        setTimeout(() => {
            scanStatus.textContent = 'Scanning...';

            setTimeout(() => {
                const success = Math.random() < 0.8;

                if (success) {
                    scanStatus.textContent = '✓ Verified';
                    scanStatus.style.color = 'var(--success)';
                } else {
                    scanStatus.textContent = '✗ Verification Failed';
                    scanStatus.style.color = 'var(--danger)';
                }

                setTimeout(() => {
                    modal.classList.remove('active');
                    scanStatus.style.color = 'var(--primary)';
                    resolve(success);
                }, 1000);
            }, 2000);
        }, 500);
    });
}

// Theme toggle
document.getElementById('theme-toggle').addEventListener('click', () => {
    document.body.classList.toggle('light-mode');
});

// Sound toggle
const soundToggle = document.getElementById('sound-toggle');
soundToggle.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    soundToggle.classList.toggle('active');
    soundToggle.title = soundEnabled ? 'Toggle sound (ON)' : 'Toggle sound (OFF)';
    soundToggle.style.opacity = soundEnabled ? '1' : '0.5';
});

// Export functionality
document.getElementById('export-btn').addEventListener('click', () => {
    if (stats.transactions.length === 0) {
        alert('No transactions to export yet!');
        return;
    }

    const dataStr = JSON.stringify(stats.transactions, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nfc-transactions-${Date.now()}.json`;
    link.click();
    URL.revokeObjectURL(url);

    addRunningLog('info', `Exported ${stats.transactions.length} transactions`);
});
