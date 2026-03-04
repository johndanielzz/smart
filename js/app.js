/**
 * SmartSales Pro - Main Application
 * Core application logic and initialization
 */

const App = {
    /**
     * Initialize the application
     */
    init: function() {
        this.setupTheme();
        this.ensureCurrencyIsGMD();
        this.setupNavigation();
        this.setupEventListeners();
        this.setupKeyboardShortcuts();
        this.syncSettingsUI();
        this.navigateFromHash();
        
        // Initialize modules
        ProductsModule.init();
        SalesModule.init();
        ReportsModule.init();
        
        // Update dashboard
        this.updateDashboard();
        
        // Hide loading overlay
        this.hideLoading();
        
        console.log('SmartSales Pro initialized');
    },
    
    /**
     * Setup theme
     */
    setupTheme: function() {
        const theme = AppStorage.getTheme();
        
        if (theme === 'auto') {
            // Check system preference
            const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
            document.body.dataset.theme = prefersDark ? 'dark' : 'light';
        } else {
            document.body.dataset.theme = theme;
        }
        
        this.updateThemeIcon();
    },
    
    /**
     * Toggle theme
     */
    toggleTheme: function() {
        const currentTheme = document.body.dataset.theme;
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        
        document.body.dataset.theme = newTheme;
        AppStorage.saveTheme(newTheme);
        
        this.updateThemeIcon();
        
        // Refresh charts for new theme
        if (typeof ReportsModule !== 'undefined') {
            ReportsModule.refreshCharts();
        }
    },
    
    /**
     * Update theme icon
     */
    updateThemeIcon: function() {
        const themeToggle = document.getElementById('themeToggle');
        if (!themeToggle) return;
        
        const icon = themeToggle.querySelector('i');
        if (document.body.dataset.theme === 'dark') {
            icon.className = 'fas fa-sun';
        } else {
            icon.className = 'fas fa-moon';
        }
    },
    
    /**
     * Set specific theme
     */
    setTheme: function(theme) {
        AppStorage.saveTheme(theme);
        
        if (theme === 'auto') {
            const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
            document.body.dataset.theme = prefersDark ? 'dark' : 'light';
        } else {
            document.body.dataset.theme = theme;
        }
        
        this.updateThemeIcon();
        
        // Update active state
        document.querySelectorAll('.theme-option').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.theme === theme);
        });
        
        // Refresh charts
        if (typeof ReportsModule !== 'undefined') {
            ReportsModule.refreshCharts();
        }
    },
    
    /**
     * Setup navigation
     */
    setupNavigation: function() {
        const navItems = document.querySelectorAll('.sidebar-nav li');
        
        navItems.forEach(item => {
            item.addEventListener('click', (e) => {
                const section = item.dataset.section;
                if (!section) return;

                e.preventDefault();
                this.navigateTo(section);
            });
        });
    },
    
    /**
     * Navigate to section
     */
    navigateTo: function(section) {
        // Update nav active state
        document.querySelectorAll('.sidebar-nav li').forEach(item => {
            item.classList.toggle('active', item.dataset.section === section);
        });
        
        // Update section visibility
        document.querySelectorAll('.section').forEach(sec => {
            sec.classList.remove('active');
        });
        
        const targetSection = document.getElementById(`${section}-section`);
        if (targetSection) {
            targetSection.classList.add('active');
        }
        
        // Update page title
        const titles = {
            dashboard: 'Dashboard',
            products: 'Products',
            sales: 'Sales',
            reports: 'Reports & Analytics',
            settings: 'Settings'
        };
        
        const titleEl = document.getElementById('pageTitle');
        if (titleEl) {
            titleEl.textContent = titles[section] || 'Dashboard';
        }
        
        // Close sidebar on mobile
        this.closeSidebar();
    },

    /**
     * Navigate to the section from URL hash (if provided)
     */
    navigateFromHash: function() {
        const section = (window.location.hash || '').replace('#', '').trim().toLowerCase();
        const supported = ['dashboard', 'products', 'sales', 'reports', 'settings'];

        if (supported.includes(section)) {
            this.navigateTo(section);
        }
    },
    
    /**
     * Setup event listeners
     */
    setupEventListeners: function() {
        // Theme toggle
        const themeToggle = document.getElementById('themeToggle');
        if (themeToggle) {
            themeToggle.addEventListener('click', () => this.toggleTheme());
        }
        
        // Menu toggle (mobile)
        const menuToggle = document.getElementById('menuToggle');
        if (menuToggle) {
            menuToggle.addEventListener('click', () => this.toggleSidebar());
        }
        
        // Sidebar close button
        const sidebarClose = document.getElementById('sidebarClose');
        if (sidebarClose) {
            sidebarClose.addEventListener('click', () => this.closeSidebar());
        }
        
        // Close sidebar when clicking overlay
        document.addEventListener('click', (e) => {
            const sidebar = document.getElementById('sidebar');
            const menuBtn = document.getElementById('menuToggle');
            
            if (sidebar && !sidebar.contains(e.target) && !menuBtn.contains(e.target)) {
                this.closeSidebar();
            }
        });
        
        // Modal close on overlay click
        document.querySelectorAll('.modal-overlay').forEach(overlay => {
            overlay.addEventListener('click', () => {
                const modal = overlay.closest('.modal');
                if (modal) {
                    modal.classList.remove('active');
                }
            });
        });
        
        // Close modal on Escape
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                document.querySelectorAll('.modal.active').forEach(modal => {
                    modal.classList.remove('active');
                });
            }
        });
        
        // Close modals with close buttons
        document.querySelectorAll('.modal-close').forEach(btn => {
            btn.addEventListener('click', () => {
                const modal = btn.closest('.modal');
                if (modal) {
                    modal.classList.remove('active');
                }
            });
        });

        window.addEventListener('hashchange', () => {
            this.navigateFromHash();
        });
    },
    
    /**
     * Setup keyboard shortcuts
     */
    setupKeyboardShortcuts: function() {
        document.addEventListener('keydown', (e) => {
            // Ctrl/Cmd + N - New Sale
            if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
                e.preventDefault();
                if (document.getElementById('sales-section').classList.contains('active')) {
                    SalesModule.openSaleModal();
                } else {
                    this.navigateTo('sales');
                    setTimeout(() => SalesModule.openSaleModal(), 300);
                }
            }
            
            // Ctrl/Cmd + P - Add Product
            if ((e.ctrlKey || e.metaKey) && e.key === 'p') {
                e.preventDefault();
                if (document.getElementById('products-section').classList.contains('active')) {
                    ProductsModule.openProductModal();
                } else {
                    this.navigateTo('products');
                    setTimeout(() => ProductsModule.openProductModal(), 300);
                }
            }
            
            // Ctrl/Cmd + D - Toggle Dark Mode
            if ((e.ctrlKey || e.metaKey) && e.key === 'd') {
                e.preventDefault();
                this.toggleTheme();
            }
            
            // Ctrl/Cmd + E - Export Data
            if ((e.ctrlKey || e.metaKey) && e.key === 'e') {
                e.preventDefault();
                exportToPDF();
            }
        });
    },
    
    /**
     * Toggle sidebar (mobile)
     */
    toggleSidebar: function() {
        const sidebar = document.getElementById('sidebar');
        sidebar.classList.toggle('active');
        
        // Create overlay if not exists
        let overlay = document.querySelector('.sidebar-overlay');
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.className = 'sidebar-overlay';
            document.body.appendChild(overlay);
        }
        overlay.classList.toggle('active');
    },
    
    /**
     * Close sidebar
     */
    closeSidebar: function() {
        const sidebar = document.getElementById('sidebar');
        const overlay = document.querySelector('.sidebar-overlay');
        
        if (sidebar) sidebar.classList.remove('active');
        if (overlay) overlay.classList.remove('active');
    },
    
    /**
     * Update dashboard statistics
     */
    updateDashboard: function() {
        const stats = AppStorage.getStatistics();
        const currency = AppStorage.getCurrency();
        
        // Update summary cards
        const totalProductsEl = document.getElementById('totalProducts');
        if (totalProductsEl) {
            this.animateCounter(totalProductsEl, stats.totalProducts);
        }
        
        const totalSalesEl = document.getElementById('totalSales');
        if (totalSalesEl) {
            this.animateCounter(totalSalesEl, stats.totalSales);
        }
        
        const revenueTodayEl = document.getElementById('revenueToday');
        if (revenueTodayEl) {
            revenueTodayEl.textContent = `${currency}${stats.revenueToday.toFixed(2)}`;
        }
        
        const revenueWeekEl = document.getElementById('revenueWeek');
        if (revenueWeekEl) {
            revenueWeekEl.textContent = `${currency}${stats.revenueWeek.toFixed(2)}`;
        }
        
        const revenueMonthEl = document.getElementById('revenueMonth');
        if (revenueMonthEl) {
            revenueMonthEl.textContent = `${currency}${stats.revenueMonth.toFixed(2)}`;
        }
        
        const bestSellerEl = document.getElementById('bestSeller');
        if (bestSellerEl) {
            bestSellerEl.textContent = stats.bestSeller;
        }

        const topCustomerEl = document.getElementById('topCustomer');
        if (topCustomerEl) {
            topCustomerEl.textContent = stats.topCustomer || '-';
        }

        const lowStockCountEl = document.getElementById('lowStockCount');
        if (lowStockCountEl) {
            lowStockCountEl.textContent = stats.lowStockCount || 0;
        }

        this.updateGoalProgress(stats, currency);
        
        // Update recent sales table
        this.renderRecentSales();
        this.renderLowStockAlerts();
        
        // Update notification badge
        this.updateNotificationBadge();
    },

    /**
     * Update monthly goal progress card
     */
    updateGoalProgress: function(stats, currency) {
        const goal = parseFloat(stats.monthlyGoal || 0);
        const progress = parseFloat(stats.monthlyGoalProgress || 0);
        const remaining = parseFloat(stats.monthlyGoalRemaining || 0);

        const fill = document.getElementById('goalProgressFill');
        const value = document.getElementById('goalProgressValue');
        const label = document.getElementById('goalProgressLabel');

        if (!fill || !value || !label) return;

        if (goal <= 0) {
            fill.style.width = '0%';
            value.textContent = 'No goal set';
            label.textContent = 'Set a monthly goal in Settings';
            return;
        }

        fill.style.width = `${Math.min(100, progress).toFixed(1)}%`;
        value.textContent = `${currency}${stats.revenueMonth.toFixed(2)} / ${currency}${goal.toFixed(2)}`;
        label.textContent = remaining > 0
            ? `${currency}${remaining.toFixed(2)} remaining`
            : 'Goal reached';
    },

    /**
     * Render low stock alerts list
     */
    renderLowStockAlerts: function() {
        const list = document.getElementById('lowStockList');
        if (!list) return;

        const lowStockProducts = AppStorage.getLowStockProducts();

        if (lowStockProducts.length === 0) {
            list.innerHTML = `
                <li class="low-stock-empty">
                    <i class="fas fa-check-circle"></i>
                    <span>All tracked products are healthy</span>
                </li>
            `;
            return;
        }

        list.innerHTML = lowStockProducts.slice(0, 6).map(product => `
            <li>
                <div class="low-stock-name">${this.escapeHtml(product.name)}</div>
                <div class="low-stock-meta">
                    <span class="stock-now">${product.stock} left</span>
                    <span class="stock-threshold">Threshold: ${product.lowStockThreshold}</span>
                </div>
            </li>
        `).join('');
    },
    
    /**
     * Render recent sales
     */
    renderRecentSales: function() {
        const tbody = document.getElementById('recentSalesTable');
        if (!tbody) return;
        
        const sales = AppStorage.getSales()
            .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
            .slice(0, 5);
        
        const currency = AppStorage.getCurrency();
        
        if (sales.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="4" class="empty-state">
                        <i class="fas fa-shopping-cart"></i>
                        <p>No recent sales</p>
                    </td>
                </tr>
            `;
            return;
        }
        
        tbody.innerHTML = sales.map(sale => `
            <tr>
                <td>${this.escapeHtml(sale.productName)}</td>
                <td>${sale.quantity}</td>
                <td><strong>${currency}${(sale.total || 0).toFixed(2)}</strong></td>
                <td>${AppStorage.formatDate(sale.date)}</td>
            </tr>
        `).join('');
    },
    
    /**
     * Animate counter
     */
    animateCounter: function(element, target) {
        const duration = 500;
        const start = 0;
        const startTime = performance.now();
        
        const update = (currentTime) => {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);
            
            // Ease out
            const easeOut = 1 - Math.pow(1 - progress, 3);
            const current = Math.floor(start + (target - start) * easeOut);
            
            element.textContent = current;
            
            if (progress < 1) {
                requestAnimationFrame(update);
            }
        };
        
        requestAnimationFrame(update);
    },
    
    /**
     * Update notification badge
     */
    updateNotificationBadge: function() {
        const badge = document.getElementById('notificationBadge');
        if (!badge) return;
        
        const todaySales = AppStorage.getTodaySales();
        const lowStock = AppStorage.getLowStockProducts();
        const alertCount = todaySales.length + lowStock.length;

        badge.textContent = alertCount;
        badge.style.display = alertCount > 0 ? 'flex' : 'none';
        badge.title = `${todaySales.length} sale(s) today, ${lowStock.length} low stock alert(s)`;
    },

    /**
     * Migrate default currency to GMD
     */
    ensureCurrencyIsGMD: function() {
        const settings = AppStorage.getSettings();
        if (!settings.currency || settings.currency === '$') {
            settings.currency = 'GMD ';
            AppStorage.saveSettings(settings);
        }
    },

    /**
     * Sync settings into UI controls
     */
    syncSettingsUI: function() {
        const settings = AppStorage.getSettings();

        const businessNameInput = document.getElementById('businessNameInput');
        if (businessNameInput) {
            businessNameInput.value = settings.businessName || 'My Store';
        }

        const businessNameDisplay = document.getElementById('businessNameDisplay');
        if (businessNameDisplay) {
            const span = businessNameDisplay.querySelector('span');
            if (span) span.textContent = settings.businessName || 'My Store';
        }

        const currencySelect = document.getElementById('currencySelect');
        if (currencySelect) {
            currencySelect.value = settings.currency || 'GMD ';
        }

        const monthlyGoalInput = document.getElementById('monthlyGoalInput');
        if (monthlyGoalInput) {
            monthlyGoalInput.value = settings.monthlyGoal > 0 ? settings.monthlyGoal : '';
        }

        const currency = settings.currency || 'GMD ';
        const pricePrefix = document.getElementById('pricePrefix');
        const salePricePrefix = document.getElementById('salePricePrefix');
        const saleTotalPrefix = document.getElementById('saleTotalPrefix');
        if (pricePrefix) pricePrefix.textContent = currency;
        if (salePricePrefix) salePricePrefix.textContent = currency;
        if (saleTotalPrefix) saleTotalPrefix.textContent = currency;

        const theme = AppStorage.getTheme();
        document.querySelectorAll('.theme-option').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.theme === theme);
        });
    },
    
    /**
     * Show toast notification
     */
    showToast: function(message, type = 'info', title = '') {
        const container = document.getElementById('toastContainer');
        if (!container) return;
        
        const icons = {
            success: 'fas fa-check-circle',
            error: 'fas fa-exclamation-circle',
            warning: 'fas fa-exclamation-triangle',
            info: 'fas fa-info-circle'
        };
        
        const titles = {
            success: title || 'Success',
            error: title || 'Error',
            warning: title || 'Warning',
            info: title || 'Info'
        };
        
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.innerHTML = `
            <div class="toast-icon">
                <i class="${icons[type]}"></i>
            </div>
            <div class="toast-content">
                <div class="toast-title">${titles[type]}</div>
                <div class="toast-message">${message}</div>
            </div>
            <button class="toast-close" onclick="this.parentElement.remove()">
                <i class="fas fa-times"></i>
            </button>
        `;
        
        container.appendChild(toast);
        
        // Auto remove after 4 seconds
        setTimeout(() => {
            toast.classList.add('removing');
            setTimeout(() => toast.remove(), 300);
        }, 4000);
    },
    
    /**
     * Show confirm dialog
     */
    showConfirm: function(title, message, onConfirm) {
        const modal = document.getElementById('confirmModal');
        if (!modal) return;
        
        document.getElementById('confirmTitle').textContent = title;
        document.getElementById('confirmMessage').textContent = message;
        
        const confirmBtn = document.getElementById('confirmBtn');
        const newConfirmBtn = confirmBtn.cloneNode(true);
        confirmBtn.parentNode.replaceChild(newConfirmBtn, confirmBtn);
        
        newConfirmBtn.addEventListener('click', () => {
            onConfirm();
            modal.classList.remove('active');
        });
        
        modal.classList.add('active');
    },
    
    /**
     * Show loading overlay
     */
    showLoading: function(message = 'Loading...') {
        const overlay = document.getElementById('loadingOverlay');
        if (overlay) {
            overlay.querySelector('p').textContent = message;
            overlay.classList.add('active');
        }
    },
    
    /**
     * Hide loading overlay
     */
    hideLoading: function() {
        const overlay = document.getElementById('loadingOverlay');
        if (overlay) {
            overlay.classList.remove('active');
        }
    },
    
    /**
     * Save business name
     */
    saveBusinessName: function() {
        const input = document.getElementById('businessNameInput');
        const name = input.value.trim() || 'My Store';
        
        const settings = AppStorage.getSettings();
        settings.businessName = name;
        AppStorage.saveSettings(settings);
        
        // Update display
        const display = document.getElementById('businessNameDisplay');
        if (display) {
            display.querySelector('span').textContent = name;
        }
        
        this.showToast('Business name saved', 'success');
    },
    
    /**
     * Save currency
     */
    saveCurrency: function() {
        const select = document.getElementById('currencySelect');
        const currency = select.value;
        
        const settings = AppStorage.getSettings();
        settings.currency = currency;
        AppStorage.saveSettings(settings);
        
        // Update all price prefixes
        document.getElementById('pricePrefix').textContent = currency;
        document.getElementById('salePricePrefix').textContent = currency;
        document.getElementById('saleTotalPrefix').textContent = currency;
        
        this.showToast('Currency saved', 'success');
        
        // Refresh data
        this.updateDashboard();
        ProductsModule.renderProducts();
        SalesModule.renderSales();
    },

    /**
     * Save monthly sales goal
     */
    saveMonthlyGoal: function() {
        const input = document.getElementById('monthlyGoalInput');
        if (!input) return;

        const rawValue = input.value.trim();
        const goal = rawValue === '' ? 0 : parseFloat(rawValue);

        if (Number.isNaN(goal) || goal < 0) {
            this.showToast('Please enter a valid monthly goal', 'warning');
            return;
        }

        const settings = AppStorage.getSettings();
        settings.monthlyGoal = goal;
        AppStorage.saveSettings(settings);

        this.showToast('Monthly goal saved', 'success');
        this.updateDashboard();
    },
    
    /**
     * Escape HTML
     */
    escapeHtml: function(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    },
    
    /**
     * Close modal
     */
    closeModal: function(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.remove('active');
        }
    }
};

// Global function for navigation
window.navigateTo = function(section) {
    App.navigateTo(section);
};

// Global function for theme
window.setTheme = function(theme) {
    App.setTheme(theme);
};

// Global function for saving business name
window.saveBusinessName = function() {
    App.saveBusinessName();
};

// Global function for saving currency
window.saveCurrency = function() {
    App.saveCurrency();
};

// Global function for saving monthly goal
window.saveMonthlyGoal = function() {
    App.saveMonthlyGoal();
};

// Global function for closing modal
window.closeModal = function(modalId) {
    App.closeModal(modalId);
};

// ============================================
// Quick Sale Module
// ============================================

const QuickSaleModule = {
    /**
     * Initialize Quick Sale
     */
    init: function() {
        this.setupQuickSaleInput();
    },

    /**
     * Setup Quick Sale input
     */
    setupQuickSaleInput: function() {
        const input = document.getElementById('quickSaleInput');
        const dropdown = document.getElementById('quickSaleDropdown');

        if (!input || !dropdown) return;

        // Input event - search products
        input.addEventListener('input', this.debounce((e) => {
            this.searchProducts(e.target.value);
        }, 200));

        // Focus event - show dropdown if has value
        input.addEventListener('focus', () => {
            if (input.value.trim()) {
                this.searchProducts(input.value);
            }
        });

        // Click outside - close dropdown
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.quick-sale-container')) {
                dropdown.classList.remove('active');
            }
        });

        // Enter key - record sale with first result
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                const query = input.value.trim();
                if (!query) return;

                const exactProduct = this.findExactProductByName(query);
                if (exactProduct) {
                    this.recordQuickSale(exactProduct.id);
                    return;
                }

                const firstItem = dropdown.querySelector('.quick-sale-item');
                if (firstItem) {
                    const productId = firstItem.dataset.productId;
                    this.recordQuickSale(productId);
                    return;
                }

                const matchedProduct = this.findFirstMatchingProduct(query);
                if (matchedProduct) {
                    this.recordQuickSale(matchedProduct.id);
                    return;
                }

                App.showToast('No matching product found', 'warning');
            }

            // Escape - close dropdown
            if (e.key === 'Escape') {
                dropdown.classList.remove('active');
                input.blur();
            }
        });
    },

    /**
     * Search products
     */
    searchProducts: function(query) {
        const input = document.getElementById('quickSaleInput');
        const dropdown = document.getElementById('quickSaleDropdown');

        if (!input || !dropdown) return;

        const products = AppStorage.getProducts();
        const currency = AppStorage.getCurrency();

        if (!query.trim()) {
            dropdown.classList.remove('active');
            return;
        }

        const searchTerm = query.toLowerCase();
        const filteredProducts = products.filter(p =>
            (p.name.toLowerCase().includes(searchTerm) || (p.code && p.code.toLowerCase().includes(searchTerm))) &&
            (p.stock === null || p.stock > 0)
        );

        if (filteredProducts.length === 0) {
            dropdown.innerHTML = `
                <div class="quick-sale-empty">
                    <i class="fas fa-search"></i>
                    <p>No products found</p>
                </div>
            `;
        } else {
            dropdown.innerHTML = filteredProducts.slice(0, 8).map(product => `
                <div class="quick-sale-item" data-product-id="${product.id}">
                    <div class="quick-sale-item-info">
                        <span class="quick-sale-item-name">${this.escapeHtml(product.name)}</span>
                        <span class="quick-sale-item-price">
                            ${currency}${parseFloat(product.price || 0).toFixed(2)}
                            ${product.code ? ` | ${this.escapeHtml(product.code)}` : ''}
                            ${product.stock === null ? '' : ` | Stock: ${product.stock}`}
                        </span>
                    </div>
                    <span class="quick-sale-item-action">
                        <i class="fas fa-bolt"></i> Click or Enter
                    </span>
                </div>
            `).join('');

            // Add click handlers
            dropdown.querySelectorAll('.quick-sale-item').forEach(item => {
                item.addEventListener('click', () => {
                    const productId = item.dataset.productId;
                    this.recordQuickSale(productId);
                });
            });
        }

        dropdown.classList.add('active');
    },

    /**
     * Record a quick sale
     */
    recordQuickSale: function(productId) {
        const input = document.getElementById('quickSaleInput');
        const dropdown = document.getElementById('quickSaleDropdown');

        const product = AppStorage.getProductById(productId);
        if (!product) return;

        // Record and auto-save to this week's store
        const result = AppStorage.recordProductSale(product.id, 1, AppStorage.getLocalDateString(), 'Walk-in');
        if (!result.success || !result.sale) {
            App.showToast(result.error || 'Unable to record sale', 'error');
            return;
        }
        const sale = result.sale;

        // Clear input
        if (input) input.value = '';
        if (dropdown) dropdown.classList.remove('active');

        // Show success toast
        this.showQuickSaleToast(product.name, sale.total);

        // Update dashboard
        if (typeof App !== 'undefined' && App.updateDashboard) {
            App.updateDashboard();
        }

        // Refresh sales module
        if (typeof SalesModule !== 'undefined') {
            SalesModule.renderSales();
        }

        if (typeof ReportsModule !== 'undefined') {
            ReportsModule.refreshCharts();
        }
    },

    /**
     * Find exact product name match
     */
    findExactProductByName: function(query) {
        const normalizedQuery = query.trim().toLowerCase();
        return AppStorage.getProducts().find(product =>
            (
                product.name.trim().toLowerCase() === normalizedQuery ||
                (product.code && product.code.trim().toLowerCase() === normalizedQuery)
            ) &&
            (product.stock === null || product.stock > 0)
        );
    },

    /**
     * Find first partial product match
     */
    findFirstMatchingProduct: function(query) {
        const normalizedQuery = query.trim().toLowerCase();
        return AppStorage.getProducts().find(product =>
            (
                product.name.toLowerCase().includes(normalizedQuery) ||
                (product.code && product.code.toLowerCase().includes(normalizedQuery))
            ) &&
            (product.stock === null || product.stock > 0)
        );
    },

    /**
     * Show quick sale toast
     */
    showQuickSaleToast: function(productName, total) {
        const currency = AppStorage.getCurrency();

        // Remove existing toast if any
        const existingToast = document.querySelector('.quick-sale-toast');
        if (existingToast) existingToast.remove();

        // Create toast
        const toast = document.createElement('div');
        toast.className = 'quick-sale-toast';
        toast.innerHTML = `
            <i class="fas fa-check-circle"></i>
            <span>Sold: <strong>${this.escapeHtml(productName)}</strong> - ${currency}${total.toFixed(2)}</span>
        `;
        document.body.appendChild(toast);

        // Auto remove after 2 seconds
        setTimeout(() => {
            toast.classList.add('removing');
            setTimeout(() => toast.remove(), 300);
        }, 2000);
    },

    /**
     * Escape HTML
     */
    escapeHtml: function(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    },

    /**
     * Debounce utility
     */
    debounce: function(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }
};

// Make QuickSaleModule available globally
window.QuickSaleModule = QuickSaleModule;

// ============================================
// Clickable Product Cards
// ============================================

const ProductClickModule = {
    /**
     * Initialize clickable product cards
     */
    init: function() {
        this.setupProductCardClicks();
    },

    /**
     * Setup click handlers for product cards
     */
    setupProductCardClicks: function() {
        // Use event delegation for dynamically rendered cards
        document.addEventListener('click', (e) => {
            const card = e.target.closest('.product-card');
            if (card && !e.target.closest('.product-actions') && !e.target.closest('.btn')) {
                const productId = card.dataset.id;
                if (productId) {
                    this.openSaleForProduct(productId, e);
                }
            }
        });
    },

    /**
     * Record direct sale from card click (Shift/Alt click opens modal)
     */
    openSaleForProduct: function(productId, clickEvent = null) {
        const product = AppStorage.getProductById(productId);
        if (!product) return;

        // Allow manual quantity/date adjustments when using modifier keys
        if (clickEvent && (clickEvent.shiftKey || clickEvent.altKey)) {
            if (typeof SalesModule !== 'undefined') {
                SalesModule.openSaleModal();

                setTimeout(() => {
                    const productSelect = document.getElementById('saleProduct');
                    if (productSelect) {
                        productSelect.value = productId;
                        SalesModule.onProductChange();
                    }
                }, 100);
            }

            App.showToast(`Recording sale for: ${product.name}`, 'info');
            return;
        }

        const result = AppStorage.recordProductSale(productId, 1, AppStorage.getLocalDateString(), 'Walk-in');
        if (!result.success) {
            App.showToast(result.error || 'Unable to record sale', 'error');
            return;
        }

        if (typeof SalesModule !== 'undefined') {
            SalesModule.renderSales();
        }

        if (typeof App !== 'undefined' && App.updateDashboard) {
            App.updateDashboard();
        }

        if (typeof ReportsModule !== 'undefined') {
            ReportsModule.refreshCharts();
        }

        App.showToast(`Sale saved: ${product.name}`, 'success');
    }
};

// Make ProductClickModule available globally
window.ProductClickModule = ProductClickModule;

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    App.init();

    // Initialize Quick Sale and Product Click modules
    QuickSaleModule.init();
    ProductClickModule.init();
});
