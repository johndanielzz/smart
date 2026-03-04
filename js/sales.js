/**
 * SmartSales Pro - Sales Module
 * Handles all sales-related functionality
 */

const SalesModule = {
    // Pagination
    currentPage: 1,
    itemsPerPage: 10,

    // Current filter
    currentFilter: 'today',
    
    // Scanner state
    scannerInstance: null,
    scannerRunning: false,
    scannerIsStarting: false,
    scannerProduct: null,
    scannerCameras: [],
    selectedScannerCameraId: '',
    scannerTorchSupported: false,
    scannerTorchEnabled: false,
    scannerSessionStats: {
        recognized: 0,
        sold: 0,
        failed: 0
    },
    lastScannerSaleId: '',
    lastScannerSaleName: '',
    lastScannedCode: '',
    lastScanTimestamp: 0,

    /**
     * Initialize sales module
     */
    init: function() {
        this.setupEventListeners();
        this.renderSales();
        this.setDefaultDate();
        this.renderScannerMatch(null, 'No code scanned yet');
        this.setScannerStatus('Camera stopped', 'info');
        this.resetScannerSessionStats();
        this.loadScannerCameras();
    },

    /**
     * Setup event listeners
     */
    setupEventListeners: function() {
        // Add Sale Button
        const addBtn = document.getElementById('addSaleBtn');
        if (addBtn) {
            addBtn.addEventListener('click', () => {
                this.openSaleModal();
            });
        }

        // Filter buttons
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                // Update active state
                document.querySelectorAll('.filter-btn').forEach(button => button.classList.remove('active'));
                btn.classList.add('active');

                // Set filter
                this.currentFilter = btn.dataset.filter;
                this.currentPage = 1;

                // Show/hide custom dates
                const customDates = document.getElementById('customDates');
                if (customDates) {
                    customDates.style.display = this.currentFilter === 'custom' ? 'flex' : 'none';
                }

                // Render sales
                this.renderSales();
            });
        });

        // Apply filter button
        const applyBtn = document.getElementById('applyFilter');
        if (applyBtn) {
            applyBtn.addEventListener('click', () => {
                this.currentPage = 1;
                this.renderSales();
            });
        }

        // Pagination
        const prevBtn = document.getElementById('prevPage');
        const nextBtn = document.getElementById('nextPage');

        if (prevBtn) {
            prevBtn.addEventListener('click', () => {
                if (this.currentPage > 1) {
                    this.currentPage--;
                    this.renderSales();
                }
            });
        }

        if (nextBtn) {
            nextBtn.addEventListener('click', () => {
                const totalPages = this.getTotalPages();
                if (this.currentPage < totalPages) {
                    this.currentPage++;
                    this.renderSales();
                }
            });
        }

        // Scanner controls
        this.setupScannerHandlers();

        // Attempt to release camera on exit
        window.addEventListener('beforeunload', () => {
            this.stopCodeScanner(true);
        });
    },

    /**
     * Set default date in sale modal
     */
    setDefaultDate: function() {
        const saleDateInput = document.getElementById('saleDate');
        if (saleDateInput) {
            saleDateInput.value = AppStorage.getLocalDateString();
        }
    },

    /**
     * Get filtered sales based on current filter
     */
    getFilteredSales: function() {
        let sales = AppStorage.getSales();

        const today = new Date();
        const todayStr = AppStorage.getLocalDateString(today);
        let startDate;
        let endDate;

        switch (this.currentFilter) {
            case 'today':
                startDate = todayStr;
                endDate = todayStr;
                break;
            case 'week':
                startDate = AppStorage.getLocalDateString(AppStorage.getWeekStartDate(today));
                endDate = todayStr;
                break;
            case 'month':
                startDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`;
                endDate = todayStr;
                break;
            case 'custom':
                startDate = document.getElementById('filterStartDate')?.value || '';
                endDate = document.getElementById('filterEndDate')?.value || '';
                break;
            case 'all':
            default:
                return sales.sort((a, b) => new Date(b.timestamp || b.date) - new Date(a.timestamp || a.date));
        }

        if (startDate && endDate) {
            sales = AppStorage.getSalesByDateRange(startDate, endDate);
        }

        return sales.sort((a, b) => new Date(b.timestamp || b.date) - new Date(a.timestamp || a.date));
    },

    /**
     * Get total pages
     */
    getTotalPages: function() {
        const sales = this.getFilteredSales();
        return Math.max(1, Math.ceil(sales.length / this.itemsPerPage));
    },

    /**
     * Render sales table
     */
    renderSales: function() {
        const tbody = document.getElementById('salesTableBody');
        if (!tbody) return;

        const sales = this.getFilteredSales();
        const currency = AppStorage.getCurrency();
        const totalPages = this.getTotalPages();

        if (this.currentPage > totalPages) {
            this.currentPage = totalPages;
        }

        const startIndex = (this.currentPage - 1) * this.itemsPerPage;
        const endIndex = startIndex + this.itemsPerPage;
        const pageSales = sales.slice(startIndex, endIndex);

        if (pageSales.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="8" class="empty-state">
                        <i class="fas fa-shopping-cart"></i>
                        <h3>No Sales Found</h3>
                        <p>Record your first sale to get started</p>
                    </td>
                </tr>
            `;
        } else {
            tbody.innerHTML = pageSales.map((sale, index) => `
                <tr>
                    <td>${startIndex + index + 1}</td>
                    <td>${this.escapeHtml(sale.productName)}</td>
                    <td>${this.escapeHtml(sale.customerName || 'Walk-in')}</td>
                    <td>${currency}${parseFloat(sale.price || 0).toFixed(2)}</td>
                    <td>${sale.quantity}</td>
                    <td><strong>${currency}${(sale.total || 0).toFixed(2)}</strong></td>
                    <td>${AppStorage.formatDate(sale.date)}</td>
                    <td>
                        <button class="btn-icon" title="Delete" onclick="SalesModule.deleteSale('${sale.id}')">
                            <i class="fas fa-trash"></i>
                        </button>
                    </td>
                </tr>
            `).join('');
        }

        // Update statistics
        this.updateStatistics(sales);

        // Update pagination
        this.updatePagination(sales);
    },

    /**
     * Update sales statistics
     */
    updateStatistics: function(sales) {
        const currency = AppStorage.getCurrency();

        // Total Revenue
        const totalRevenue = sales.reduce((sum, sale) => sum + (sale.total || 0), 0);
        const revenueEl = document.getElementById('salesTotalRevenue');
        if (revenueEl) revenueEl.textContent = `${currency}${totalRevenue.toFixed(2)}`;

        // Total Items
        const totalItems = sales.reduce((sum, sale) => sum + (sale.quantity || 0), 0);
        const itemsEl = document.getElementById('salesTotalItems');
        if (itemsEl) itemsEl.textContent = totalItems;

        // Average Sale
        const avgSale = sales.length > 0 ? totalRevenue / sales.length : 0;
        const avgEl = document.getElementById('salesAvgSale');
        if (avgEl) avgEl.textContent = `${currency}${avgSale.toFixed(2)}`;

        // Total Transactions
        const transEl = document.getElementById('salesTransactions');
        if (transEl) transEl.textContent = sales.length;
    },

    /**
     * Update pagination controls
     */
    updatePagination: function(sales) {
        const prevBtn = document.getElementById('prevPage');
        const nextBtn = document.getElementById('nextPage');
        const info = document.getElementById('paginationInfo');

        const totalPages = this.getTotalPages();

        if (prevBtn) prevBtn.disabled = this.currentPage <= 1;
        if (nextBtn) nextBtn.disabled = this.currentPage >= totalPages || sales.length === 0;

        if (info) {
            info.textContent = sales.length > 0
                ? `Page ${this.currentPage} of ${totalPages}`
                : 'No data';
        }
    },

    /**
     * Setup scanner controls
     */
    setupScannerHandlers: function() {
        const startBtn = document.getElementById('startScannerBtn');
        const stopBtn = document.getElementById('stopScannerBtn');
        const findBtn = document.getElementById('findScannedProductBtn');
        const markBtn = document.getElementById('markScannedSoldBtn');
        const codeInput = document.getElementById('scannerCodeInput');
        const cameraSelect = document.getElementById('scannerCameraSelect');
        const refreshCamerasBtn = document.getElementById('refreshScannerCamerasBtn');
        const scanImageBtn = document.getElementById('scanCodeImageBtn');
        const scanImageInput = document.getElementById('scanCodeImageInput');
        const torchBtn = document.getElementById('toggleScannerTorchBtn');
        const clearSessionBtn = document.getElementById('clearScannerSessionBtn');
        const undoBtn = document.getElementById('undoScannedSaleBtn');

        if (!startBtn || !stopBtn || !findBtn || !markBtn || !codeInput) {
            return;
        }

        startBtn.addEventListener('click', () => this.startCodeScanner());
        stopBtn.addEventListener('click', () => this.stopCodeScanner());
        findBtn.addEventListener('click', () => this.findProductByScannedCode());
        markBtn.addEventListener('click', () => this.markScannedAsSold());

        codeInput.addEventListener('keydown', (event) => {
            if (event.key === 'Enter') {
                event.preventDefault();
                this.findProductByScannedCode();
            }
        });

        if (cameraSelect) {
            cameraSelect.addEventListener('change', async () => {
                const nextCameraId = cameraSelect.value || '';
                if (nextCameraId === this.selectedScannerCameraId) return;

                this.selectedScannerCameraId = nextCameraId;

                if (this.scannerRunning) {
                    await this.stopCodeScanner(true);
                    await this.startCodeScanner();
                }
            });
        }

        if (refreshCamerasBtn) {
            refreshCamerasBtn.addEventListener('click', () => {
                this.loadScannerCameras(true);
            });
        }

        if (scanImageBtn && scanImageInput) {
            scanImageBtn.addEventListener('click', () => {
                scanImageInput.click();
            });

            scanImageInput.addEventListener('change', async (event) => {
                const file = event.target.files?.[0];
                if (!file) return;

                await this.scanCodeFromImage(file);
                event.target.value = '';
            });
        }

        if (torchBtn) {
            torchBtn.addEventListener('click', () => this.toggleScannerTorch());
        }

        if (clearSessionBtn) {
            clearSessionBtn.addEventListener('click', () => this.clearScannerSession());
        }

        if (undoBtn) {
            undoBtn.addEventListener('click', () => this.undoLastScannedSale());
        }
    },

    /**
     * Load available cameras and fill selector
     */
    loadScannerCameras: async function(showToast = false) {
        const select = document.getElementById('scannerCameraSelect');
        if (!select) return;

        if (typeof Html5Qrcode === 'undefined' || typeof Html5Qrcode.getCameras !== 'function') {
            select.innerHTML = '<option value="">Camera API not available</option>';
            return;
        }

        try {
            const cameras = await Html5Qrcode.getCameras();
            this.scannerCameras = Array.isArray(cameras) ? cameras : [];

            if (this.scannerCameras.length === 0) {
                select.innerHTML = '<option value="">No cameras found</option>';
                if (showToast) App.showToast('No camera detected on this device', 'warning');
                return;
            }

            if (!this.selectedScannerCameraId ||
                !this.scannerCameras.some(camera => camera.id === this.selectedScannerCameraId)) {
                this.selectedScannerCameraId = this.pickDefaultCameraId(this.scannerCameras);
            }

            select.innerHTML = '';
            const autoOption = document.createElement('option');
            autoOption.value = '';
            autoOption.textContent = 'Auto (Best Camera)';
            select.appendChild(autoOption);

            this.scannerCameras.forEach(camera => {
                const option = document.createElement('option');
                option.value = camera.id;
                option.textContent = camera.label || `Camera ${camera.id}`;
                select.appendChild(option);
            });

            select.value = this.selectedScannerCameraId || '';

            if (showToast) {
                App.showToast(`Loaded ${this.scannerCameras.length} camera(s)`, 'success');
            }
        } catch (error) {
            select.innerHTML = '<option value="">Auto (Back Camera)</option>';
            this.setScannerStatus('Could not load camera list. You can still use Auto mode.', 'info');
            if (showToast) {
                App.showToast('Could not load camera list', 'warning');
            }
            console.warn('Camera list load failed:', error);
        }
    },

    /**
     * Pick best camera from available list
     */
    pickDefaultCameraId: function(cameras) {
        if (!Array.isArray(cameras) || cameras.length === 0) return '';

        const preferred = cameras.find(camera => {
            const label = (camera.label || '').toLowerCase();
            return label.includes('back') || label.includes('rear') || label.includes('environment');
        });

        return preferred?.id || cameras[0].id || '';
    },

    /**
     * Build startup candidates for camera + config fallbacks
     */
    buildScannerStartCandidates: function() {
        const cameraCandidates = [];
        const configCandidates = [];

        const baseConfig = {
            fps: 10,
            qrbox: { width: 220, height: 220 }
        };

        const advancedConfig = {
            ...baseConfig,
            aspectRatio: 1.333334,
            experimentalFeatures: {
                useBarCodeDetectorIfSupported: false
            }
        };

        if (typeof Html5QrcodeSupportedFormats !== 'undefined') {
            advancedConfig.formatsToSupport = [
                Html5QrcodeSupportedFormats.QR_CODE,
                Html5QrcodeSupportedFormats.CODE_128,
                Html5QrcodeSupportedFormats.CODE_39,
                Html5QrcodeSupportedFormats.EAN_13,
                Html5QrcodeSupportedFormats.EAN_8
            ];
        }

        configCandidates.push(advancedConfig, baseConfig);

        if (this.selectedScannerCameraId) {
            cameraCandidates.push(this.selectedScannerCameraId);
            cameraCandidates.push({ deviceId: { exact: this.selectedScannerCameraId } });
        }

        cameraCandidates.push({ facingMode: { ideal: 'environment' } });
        cameraCandidates.push({ facingMode: 'environment' });
        cameraCandidates.push({ facingMode: { ideal: 'user' } });
        cameraCandidates.push({ facingMode: 'user' });

        if (this.scannerCameras.length > 0) {
            const firstCameraId = this.scannerCameras[0]?.id;
            if (firstCameraId && !cameraCandidates.some(candidate => candidate === firstCameraId)) {
                cameraCandidates.push(firstCameraId);
            }
        }

        return { cameraCandidates, configCandidates };
    },

    /**
     * Convert scanner errors to clear user-facing messages
     */
    describeScannerError: function(error) {
        const name = (error?.name || '').toLowerCase();
        const message = (error?.message || '').toLowerCase();

        if (name.includes('notallowed') || message.includes('permission')) {
            return 'Camera permission denied. Allow camera access in browser settings.';
        }

        if (name.includes('notfound') || message.includes('no camera')) {
            return 'No camera found on this device.';
        }

        if (name.includes('notreadable') || message.includes('could not start video source')) {
            return 'Camera is busy. Close other apps/tabs using camera and retry.';
        }

        if (name.includes('overconstrained') || message.includes('constraint')) {
            return 'Camera constraints failed. Try a different camera source.';
        }

        if (name.includes('security') || message.includes('secure')) {
            return 'Camera requires HTTPS or localhost.';
        }

        return error?.message || 'Unable to start camera scanner';
    },

    /**
     * Reset scanner session counters and highlights
     */
    resetScannerSessionStats: function() {
        this.scannerSessionStats = {
            recognized: 0,
            sold: 0,
            failed: 0
        };
        this.lastScannerSaleId = '';
        this.lastScannerSaleName = '';
        this.updateScannerSessionUI('None');
        this.updateUndoScannerButton();
        this.updateTorchButtonState(
            this.scannerRunning ? this.scannerTorchSupported : false,
            this.scannerRunning ? this.scannerTorchEnabled : false
        );
    },

    /**
     * Clear scanner session from UI action
     */
    clearScannerSession: function() {
        this.resetScannerSessionStats();

        const codeInput = document.getElementById('scannerCodeInput');
        const quantityInput = document.getElementById('scannerQuantity');
        const customerInput = document.getElementById('scannerCustomer');

        if (codeInput) codeInput.value = '';
        if (quantityInput) quantityInput.value = '1';
        if (customerInput && !customerInput.value.trim()) {
            customerInput.value = 'Walk-in';
        }

        this.renderScannerMatch(null, 'No code scanned yet');
        this.setScannerStatus('Scanner session cleared', 'info');
    },

    /**
     * Update scanner session UI
     */
    updateScannerSessionUI: function(lastEvent = '') {
        const recognizedEl = document.getElementById('scannerSessionRecognized');
        const soldEl = document.getElementById('scannerSessionSold');
        const failedEl = document.getElementById('scannerSessionFailed');
        const lastEl = document.getElementById('scannerSessionLast');

        if (recognizedEl) recognizedEl.textContent = this.scannerSessionStats.recognized;
        if (soldEl) soldEl.textContent = this.scannerSessionStats.sold;
        if (failedEl) failedEl.textContent = this.scannerSessionStats.failed;
        if (lastEl && lastEvent) lastEl.textContent = lastEvent;
    },

    /**
     * Increment scanner session stat
     */
    incrementScannerStat: function(type, lastEvent) {
        if (!Object.prototype.hasOwnProperty.call(this.scannerSessionStats, type)) {
            return;
        }

        this.scannerSessionStats[type] += 1;
        this.updateScannerSessionUI(lastEvent);
    },

    /**
     * Play feedback for scan events
     */
    playScannerFeedback: function(kind = 'success') {
        if (navigator.vibrate) {
            navigator.vibrate(kind === 'error' ? [50, 40, 50] : [40]);
        }

        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return;

        try {
            if (!this._scannerAudioContext) {
                this._scannerAudioContext = new AudioContextClass();
            }

            if (this._scannerAudioContext.state === 'suspended') {
                this._scannerAudioContext.resume();
            }

            const now = this._scannerAudioContext.currentTime;
            const oscillator = this._scannerAudioContext.createOscillator();
            const gain = this._scannerAudioContext.createGain();

            oscillator.type = 'sine';
            oscillator.frequency.value = kind === 'error' ? 220 : 880;
            gain.gain.value = 0.0001;
            gain.gain.exponentialRampToValueAtTime(0.08, now + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);

            oscillator.connect(gain);
            gain.connect(this._scannerAudioContext.destination);
            oscillator.start(now);
            oscillator.stop(now + 0.13);
        } catch (error) {
            console.warn('Scanner audio feedback unavailable:', error);
        }
    },

    /**
     * Update torch button state and label
     */
    updateTorchButtonState: function(supported = false, enabled = false) {
        this.scannerTorchSupported = Boolean(supported);
        this.scannerTorchEnabled = Boolean(enabled && supported);

        const torchBtn = document.getElementById('toggleScannerTorchBtn');
        if (!torchBtn) return;

        torchBtn.disabled = !this.scannerRunning || !this.scannerTorchSupported;

        if (!this.scannerRunning) {
            torchBtn.innerHTML = '<i class="fas fa-lightbulb"></i> Torch Off';
            return;
        }

        if (!this.scannerTorchSupported) {
            torchBtn.innerHTML = '<i class="fas fa-lightbulb"></i> Torch N/A';
            return;
        }

        if (this.scannerTorchEnabled) {
            torchBtn.innerHTML = '<i class="fas fa-bolt"></i> Torch On';
        } else {
            torchBtn.innerHTML = '<i class="fas fa-lightbulb"></i> Torch Off';
        }
    },

    /**
     * Probe and apply torch capability from current running camera
     */
    syncTorchCapability: function() {
        if (!this.scannerInstance || !this.scannerRunning) {
            this.updateTorchButtonState(false, false);
            return;
        }

        let torchSupported = false;

        try {
            if (typeof this.scannerInstance.getRunningTrackCapabilities === 'function') {
                const capabilities = this.scannerInstance.getRunningTrackCapabilities() || {};
                torchSupported = Boolean(capabilities.torch);
            }
        } catch (error) {
            console.warn('Could not read camera capabilities:', error);
        }

        this.updateTorchButtonState(torchSupported, false);
    },

    /**
     * Toggle camera torch
     */
    toggleScannerTorch: async function() {
        if (!this.scannerRunning || !this.scannerInstance) {
            this.setScannerStatus('Start camera before using torch', 'info');
            return;
        }

        if (!this.scannerTorchSupported) {
            this.setScannerStatus('Torch is not supported on this camera', 'info');
            return;
        }

        const nextState = !this.scannerTorchEnabled;

        try {
            if (typeof this.scannerInstance.applyVideoConstraints !== 'function') {
                this.setScannerStatus('Torch control is not supported in this browser', 'info');
                return;
            }

            await this.scannerInstance.applyVideoConstraints({
                advanced: [{ torch: nextState }]
            });

            this.updateTorchButtonState(true, nextState);
            this.setScannerStatus(nextState ? 'Torch enabled' : 'Torch disabled', 'info');
        } catch (error) {
            console.warn('Torch toggle failed:', error);
            this.updateTorchButtonState(this.scannerTorchSupported, this.scannerTorchEnabled);
            this.setScannerStatus('Could not change torch state', 'error');
        }
    },

    /**
     * Enable/disable undo button for scanned sales
     */
    updateUndoScannerButton: function() {
        const undoBtn = document.getElementById('undoScannedSaleBtn');
        if (!undoBtn) return;

        undoBtn.disabled = !this.lastScannerSaleId;
    },

    /**
     * Undo last sale recorded through scanner mark-sold flow
     */
    undoLastScannedSale: function() {
        if (!this.lastScannerSaleId) {
            this.setScannerStatus('No scanned sale available to undo', 'info');
            return;
        }

        AppStorage.deleteSale(this.lastScannerSaleId);
        const undoneName = this.lastScannerSaleName || 'product';

        this.lastScannerSaleId = '';
        this.lastScannerSaleName = '';
        this.updateUndoScannerButton();

        this.scannerSessionStats.sold = Math.max(0, this.scannerSessionStats.sold - 1);
        this.updateScannerSessionUI(`Undo sale: ${undoneName}`);

        this.renderSales();
        this.populateProductDropdown();
        if (typeof App !== 'undefined' && App.updateDashboard) {
            App.updateDashboard();
        }
        if (typeof ReportsModule !== 'undefined') {
            ReportsModule.refreshCharts();
        }

        this.setScannerStatus(`Last scanned sale removed: ${undoneName}`, 'success');
        App.showToast(`Undid scanner sale: ${undoneName}`, 'success');
    },

    /**
     * Set scanner status text
     */
    setScannerStatus: function(message, type = 'info') {
        const status = document.getElementById('scannerStatusText');
        if (!status) return;

        status.textContent = message;
        status.classList.remove('status-info', 'status-error', 'status-success');
        status.classList.add(`status-${type}`);
    },

    /**
     * Render scanner product match
     */
    renderScannerMatch: function(product = null, message = '') {
        const matchBox = document.getElementById('scannerMatchResult');
        const markBtn = document.getElementById('markScannedSoldBtn');
        const currency = AppStorage.getCurrency();

        if (!matchBox || !markBtn) return;

        if (!product) {
            this.scannerProduct = null;
            markBtn.disabled = true;
            matchBox.innerHTML = `
                <i class="fas fa-info-circle"></i>
                <span>${this.escapeHtml(message || 'No code scanned yet')}</span>
            `;
            matchBox.classList.remove('scanner-match-ok');
            matchBox.classList.add('scanner-match-empty');
            return;
        }

        this.scannerProduct = product;
        markBtn.disabled = false;

        const stockLabel = product.stock === null ? 'Unlimited stock' : `${product.stock} in stock`;
        matchBox.innerHTML = `
            <div>
                <strong>${this.escapeHtml(product.name)}</strong>
                <div class="scanner-match-meta">
                    <span>Code: ${this.escapeHtml(product.code || '-')}</span>
                    <span>Price: ${currency}${parseFloat(product.price || 0).toFixed(2)}</span>
                    <span>${this.escapeHtml(stockLabel)}</span>
                </div>
            </div>
        `;
        matchBox.classList.remove('scanner-match-empty');
        matchBox.classList.add('scanner-match-ok');
    },

    /**
     * Start camera scanner
     */
    startCodeScanner: async function() {
        if (this.scannerRunning || this.scannerIsStarting) return;

        if (typeof Html5Qrcode === 'undefined') {
            this.setScannerStatus('Scanner library not loaded', 'error');
            App.showToast('Scanner library not loaded', 'error');
            return;
        }

        const contextAllowed = window.isSecureContext ||
            ['localhost', '127.0.0.1'].includes(window.location.hostname) ||
            window.location.protocol === 'https:' ||
            window.location.protocol === 'file:';

        if (!contextAllowed) {
            this.setScannerStatus('Camera requires HTTPS or localhost', 'error');
            App.showToast('Use HTTPS or localhost for camera access', 'warning');
            return;
        }

        const startBtn = document.getElementById('startScannerBtn');
        const stopBtn = document.getElementById('stopScannerBtn');
        this.scannerIsStarting = true;

        try {
            if (!this.selectedScannerCameraId && this.scannerCameras.length === 0) {
                await this.loadScannerCameras();
            }

            // Ensure previous scanner instance is fully released before retries.
            if (this.scannerInstance) {
                try {
                    await this.scannerInstance.clear();
                } catch (cleanupError) {
                    console.warn('Scanner pre-start clear warning:', cleanupError);
                }
                this.scannerInstance = null;
            }

            const { cameraCandidates, configCandidates } = this.buildScannerStartCandidates();
            let started = false;
            let lastError = null;

            for (const cameraCandidate of cameraCandidates) {
                if (started) break;

                for (const configCandidate of configCandidates) {
                    this.scannerInstance = new Html5Qrcode('scannerViewport');

                    try {
                        await this.scannerInstance.start(
                            cameraCandidate,
                            configCandidate,
                            (decodedText) => this.handleDetectedCode(decodedText),
                            () => {}
                        );

                        started = true;
                        break;
                    } catch (attemptError) {
                        lastError = attemptError;

                        try {
                            await this.scannerInstance.clear();
                        } catch (clearError) {
                            // Ignore per-attempt cleanup failures.
                        }

                        this.scannerInstance = null;
                    }
                }
            }

            if (!started) {
                throw lastError || new Error('No camera startup strategy succeeded');
            }

            this.scannerRunning = true;
            if (startBtn) startBtn.disabled = true;
            if (stopBtn) stopBtn.disabled = false;
            this.syncTorchCapability();
            setTimeout(() => this.syncTorchCapability(), 500);
            this.setScannerStatus('Camera running. Align code inside the frame.', 'success');
        } catch (error) {
            this.scannerRunning = false;
            this.scannerInstance = null;
            if (startBtn) startBtn.disabled = false;
            if (stopBtn) stopBtn.disabled = true;
            this.updateTorchButtonState(false, false);
            const details = this.describeScannerError(error);
            const onFileProtocol = window.location.protocol === 'file:';
            const statusMessage = onFileProtocol
                ? `${details} If this is opened via file, run from localhost.`
                : details;
            this.setScannerStatus(statusMessage, 'error');
            App.showToast(statusMessage, 'error');
            console.error(error);
        } finally {
            this.scannerIsStarting = false;
        }
    },

    /**
     * Scan barcode/QR from image file
     */
    scanCodeFromImage: async function(file) {
        if (!file) return;

        if (typeof Html5Qrcode === 'undefined') {
            this.setScannerStatus('Scanner library not loaded', 'error');
            App.showToast('Scanner library not loaded', 'error');
            return;
        }

        if (!file.type.startsWith('image/')) {
            this.setScannerStatus('Please choose a valid image file', 'error');
            return;
        }

        if (this.scannerRunning) {
            await this.stopCodeScanner(true);
        }

        this.setScannerStatus('Scanning image...', 'info');

        const tempId = `scan-image-temp-${Date.now()}`;
        const tempContainer = document.createElement('div');
        tempContainer.id = tempId;
        tempContainer.style.display = 'none';
        document.body.appendChild(tempContainer);

        const imageScanner = new Html5Qrcode(tempId);

        try {
            const decodedText = await imageScanner.scanFile(file, true);
            const extracted = this.extractPossibleProductCode(decodedText);
            const code = (extracted || decodedText || '').trim();

            const input = document.getElementById('scannerCodeInput');
            if (input) input.value = code;

            this.findProductByScannedCode(true, code);
        } catch (error) {
            this.renderScannerMatch(null, 'No readable code found in image');
            this.setScannerStatus('Image scan failed. Use a clearer, closer image.', 'error');
            this.incrementScannerStat('failed', 'Image scan failed');
            this.playScannerFeedback('error');
            App.showToast('Could not detect code from image', 'warning');
            console.warn('Image scan failed:', error);
        } finally {
            try {
                await imageScanner.clear();
            } catch (clearError) {
                console.warn('Image scanner clear warning:', clearError);
            }
            tempContainer.remove();
        }
    },

    /**
     * Stop camera scanner
     */
    stopCodeScanner: async function(silent = false) {
        const startBtn = document.getElementById('startScannerBtn');
        const stopBtn = document.getElementById('stopScannerBtn');

        if (!this.scannerInstance || !this.scannerRunning) {
            if (startBtn) startBtn.disabled = false;
            if (stopBtn) stopBtn.disabled = true;
            this.updateTorchButtonState(false, false);
            if (!silent) this.setScannerStatus('Camera stopped', 'info');
            return;
        }

        try {
            if (this.scannerTorchSupported &&
                this.scannerTorchEnabled &&
                typeof this.scannerInstance.applyVideoConstraints === 'function') {
                await this.scannerInstance.applyVideoConstraints({ advanced: [{ torch: false }] });
            }

            await this.scannerInstance.stop();
            await this.scannerInstance.clear();
        } catch (error) {
            console.warn('Scanner stop warning:', error);
        }

        this.scannerRunning = false;
        this.scannerInstance = null;
        this.updateTorchButtonState(false, false);
        if (startBtn) startBtn.disabled = false;
        if (stopBtn) stopBtn.disabled = true;
        if (!silent) this.setScannerStatus('Camera stopped', 'info');
    },

    /**
     * Handle detected scanner code
     */
    handleDetectedCode: function(rawCode) {
        const extracted = this.extractPossibleProductCode(rawCode);
        const code = (extracted || rawCode || '').trim();
        if (!code) return;

        const dedupeKey = AppStorage.normalizeProductCodeLoose
            ? AppStorage.normalizeProductCodeLoose(code)
            : code;

        const now = Date.now();
        if (this.lastScannedCode === dedupeKey && now - this.lastScanTimestamp < 1500) {
            return;
        }

        this.lastScannedCode = dedupeKey;
        this.lastScanTimestamp = now;

        const input = document.getElementById('scannerCodeInput');
        if (input) input.value = code;

        this.findProductByScannedCode(true, code);
    },

    /**
     * Extract likely product code from scanner payload
     */
    extractPossibleProductCode: function(rawValue) {
        const text = (rawValue || '').toString().trim();
        if (!text) return '';

        try {
            const parsed = JSON.parse(text);
            if (parsed && typeof parsed === 'object') {
                const candidates = [parsed.code, parsed.productCode, parsed.sku];
                const match = candidates.find(value => typeof value === 'string' && value.trim());
                if (match) return match.trim();
            }
        } catch (error) {
            // Not JSON payload.
        }

        try {
            const url = new URL(text);
            const queryCode = url.searchParams.get('code') ||
                url.searchParams.get('productCode') ||
                url.searchParams.get('sku');
            if (queryCode) return queryCode.trim();
        } catch (error) {
            // Not URL payload.
        }

        const keyValueMatch = text.match(/(?:code|productcode|sku)\s*[:=]\s*([A-Za-z0-9\-_]+)/i);
        if (keyValueMatch && keyValueMatch[1]) {
            return keyValueMatch[1].trim();
        }

        const tokenMatch = text.match(/[A-Za-z0-9]+(?:[-_][A-Za-z0-9]+)+/);
        if (tokenMatch && tokenMatch[0]) {
            return tokenMatch[0].trim();
        }

        return text;
    },

    /**
     * Resolve scanned code to product
     */
    findProductByScannedCode: function(fromCamera = false, overrideCode = '') {
        const input = document.getElementById('scannerCodeInput');
        if (!input) return;

        const code = (overrideCode || input.value || '').trim();
        if (!code) {
            this.renderScannerMatch(null, 'Enter or scan a code first');
            this.setScannerStatus('Waiting for code', 'info');
            return;
        }

        if (input.value !== code) {
            input.value = code;
        }

        const product = AppStorage.getProductByCode(code);
        if (!product) {
            this.renderScannerMatch(null, `No product found for code: ${code}`);
            this.setScannerStatus('Code scanned but no product matched', 'error');
            if (fromCamera) {
                this.incrementScannerStat('failed', `No match: ${code}`);
                this.playScannerFeedback('error');
                App.showToast('Code scanned, but no product matched', 'warning');
            } else {
                this.updateScannerSessionUI(`Manual no match: ${code}`);
            }
            return;
        }

        this.renderScannerMatch(product);
        this.setScannerStatus('Product recognized. Tap "Mark Sold" to record sale.', 'success');
        if (fromCamera) {
            this.incrementScannerStat('recognized', `Recognized: ${product.name}`);
            this.playScannerFeedback('success');
            App.showToast(`Recognized: ${product.name}`, 'success');

            const autoMark = Boolean(document.getElementById('scannerAutoMarkSold')?.checked);
            if (autoMark) {
                this.markScannedAsSold();
            }
        } else {
            this.updateScannerSessionUI(`Manual find: ${product.name}`);
        }
    },

    /**
     * Record sale from scanned code after seller confirmation
     */
    markScannedAsSold: function() {
        if (!this.scannerProduct) {
            this.renderScannerMatch(null, 'Scan a product code first');
            return;
        }

        const quantityInput = document.getElementById('scannerQuantity');
        const customerInput = document.getElementById('scannerCustomer');
        const codeInput = document.getElementById('scannerCodeInput');

        const quantity = Math.max(1, parseInt(quantityInput?.value, 10) || 1);
        const customerName = (customerInput?.value || '').trim() || 'Walk-in';

        const result = AppStorage.recordProductSale(
            this.scannerProduct.id,
            quantity,
            AppStorage.getLocalDateString(),
            customerName
        );

        if (!result.success) {
            this.setScannerStatus(result.error || 'Unable to record scanned sale', 'error');
            this.incrementScannerStat('failed', result.error || 'Sale record failed');
            this.playScannerFeedback('error');
            App.showToast(result.error || 'Unable to record scanned sale', 'error');
            return;
        }

        this.lastScannerSaleId = result.sale?.id || '';
        this.lastScannerSaleName = this.scannerProduct.name;
        this.incrementScannerStat('sold', `Sold: ${this.scannerProduct.name}`);
        this.updateUndoScannerButton();

        // Refresh all dependent views
        this.renderSales();
        this.populateProductDropdown();
        if (typeof App !== 'undefined' && App.updateDashboard) {
            App.updateDashboard();
        }
        if (typeof ReportsModule !== 'undefined') {
            ReportsModule.refreshCharts();
        }

        this.playScannerFeedback('success');
        App.showToast(`Scanned sale recorded: ${this.scannerProduct.name}`, 'success');

        // Keep scanner running, but reset confirmation fields
        if (quantityInput) quantityInput.value = '1';
        if (codeInput) codeInput.value = '';
        this.renderScannerMatch(null, 'Sale recorded. Scan the next product.');
        this.setScannerStatus('Ready for next scan', 'success');
    },

    /**
     * Populate product dropdown in sale modal
     */
    populateProductDropdown: function() {
        const select = document.getElementById('saleProduct');
        if (!select) return;

        const products = AppStorage.getProducts();
        const currency = AppStorage.getCurrency();

        select.innerHTML = '<option value="">Choose a product...</option>';

        products.forEach(product => {
            const stockSuffix = product.stock === null ? '' : ` | Stock: ${product.stock}`;
            const disabled = product.stock !== null && product.stock <= 0 ? 'disabled' : '';
            select.innerHTML += `
                <option value="${product.id}" data-price="${product.price}" ${disabled}>
                    ${this.escapeHtml(product.name)} [${this.escapeHtml(product.code || '-')}] - ${currency}${parseFloat(product.price || 0).toFixed(2)}${stockSuffix}
                </option>
            `;
        });
    },

    /**
     * Open sale modal
     */
    openSaleModal: function() {
        const modal = document.getElementById('saleModal');
        if (!modal) return;

        // Reset form
        document.getElementById('saleForm').reset();
        this.clearErrors();
        this.setDefaultDate();

        // Populate products
        this.populateProductDropdown();

        // Reset calculations
        document.getElementById('saleUnitPrice').value = '0.00';
        document.getElementById('saleTotal').value = '0.00';

        // Set default customer
        const customerInput = document.getElementById('saleCustomer');
        if (customerInput) {
            customerInput.value = 'Walk-in';
        }

        // Show modal
        modal.classList.add('active');

        // Setup product change listener
        const productSelect = document.getElementById('saleProduct');
        productSelect.onchange = () => this.onProductChange();
    },

    /**
     * Handle product selection change
     */
    onProductChange: function() {
        const select = document.getElementById('saleProduct');
        const selectedOption = select.options[select.selectedIndex];
        const price = selectedOption?.dataset?.price || 0;

        document.getElementById('saleUnitPrice').value = parseFloat(price).toFixed(2);
        this.calculateSaleTotal();
    },

    /**
     * Calculate sale total
     */
    calculateSaleTotal: function() {
        const quantity = parseInt(document.getElementById('saleQuantity')?.value, 10) || 0;
        const unitPrice = parseFloat(document.getElementById('saleUnitPrice')?.value) || 0;
        const total = quantity * unitPrice;

        document.getElementById('saleTotal').value = total.toFixed(2);
    },

    /**
     * Save sale
     */
    saveSale: function() {
        this.clearErrors();

        const productId = document.getElementById('saleProduct').value;
        const quantity = parseInt(document.getElementById('saleQuantity').value, 10);
        const date = document.getElementById('saleDate').value;
        const customerName = (document.getElementById('saleCustomer')?.value || '').trim() || 'Walk-in';

        // Validation
        let hasError = false;

        if (!productId) {
            this.showError('saleProductError', 'Please select a product');
            hasError = true;
        }

        if (!quantity || quantity < 1) {
            this.showError('saleQuantityError', 'Please enter a valid quantity');
            hasError = true;
        }

        if (hasError) return;

        const result = AppStorage.recordProductSale(
            productId,
            quantity,
            date || AppStorage.getLocalDateString(),
            customerName
        );

        if (!result.success) {
            this.showError('saleQuantityError', result.error || 'Unable to record sale');
            return;
        }

        // Close modal
        this.closeSaleModal();

        // Refresh
        this.renderSales();

        // Update dashboard
        if (typeof App !== 'undefined' && App.updateDashboard) {
            App.updateDashboard();
        }

        if (typeof ReportsModule !== 'undefined') {
            ReportsModule.refreshCharts();
        }

        App.showToast('Sale recorded successfully', 'success');
    },

    /**
     * Delete sale
     */
    deleteSale: function(id) {
        App.showConfirm(
            'Delete Sale',
            'Are you sure you want to delete this sale record?',
            () => {
                AppStorage.deleteSale(id);
                this.renderSales();

                // Update dashboard
                if (typeof App !== 'undefined' && App.updateDashboard) {
                    App.updateDashboard();
                }

                if (typeof ReportsModule !== 'undefined') {
                    ReportsModule.refreshCharts();
                }

                App.showToast('Sale deleted successfully', 'success');
            }
        );
    },

    /**
     * Close sale modal
     */
    closeSaleModal: function() {
        const modal = document.getElementById('saleModal');
        if (modal) {
            modal.classList.remove('active');
        }
    },

    /**
     * Show error message
     */
    showError: function(elementId, message) {
        const element = document.getElementById(elementId);
        if (element) {
            element.textContent = message;
        }
    },

    /**
     * Clear errors
     */
    clearErrors: function() {
        document.querySelectorAll('#saleForm .error-message').forEach(el => {
            el.textContent = '';
        });
    },

    /**
     * Escape HTML to prevent XSS
     */
    escapeHtml: function(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
};

// Make SalesModule available globally
window.SalesModule = SalesModule;
window.saveSale = function() {
    SalesModule.saveSale();
};
window.calculateSaleTotal = function() {
    SalesModule.calculateSaleTotal();
};
