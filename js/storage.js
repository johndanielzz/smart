/**
 * SmartSales Pro - Storage Module
 * Handles all LocalStorage operations
 */

const STORAGE_KEYS = {
    PRODUCTS: 'smartsales_products',
    SALES: 'smartsales_sales',
    WEEKLY_SALES: 'smartsales_weekly_sales',
    SETTINGS: 'smartsales_settings',
    THEME: 'smartsales_theme'
};

const AppStorage = {
    /**
     * Get local date in YYYY-MM-DD format
     */
    getLocalDateString: function(date = new Date()) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    },

    /**
     * Get week start (Sunday) for a date
     */
    getWeekStartDate: function(date = new Date()) {
        const weekStart = new Date(date);
        weekStart.setHours(0, 0, 0, 0);
        weekStart.setDate(weekStart.getDate() - weekStart.getDay());
        return weekStart;
    },

    /**
     * Build a stable key for a week using week start date
     */
    getWeekKey: function(date = new Date()) {
        const weekStart = this.getWeekStartDate(date);
        return this.getLocalDateString(weekStart);
    },

    /**
     * Default settings object
     */
    getDefaultSettings: function() {
        return {
            businessName: 'My Store',
            currency: 'GMD ',
            monthlyGoal: 0
        };
    },

    /**
     * Normalize product code format
     */
    normalizeProductCode: function(value) {
        return (value || '').toString().trim().toUpperCase();
    },

    /**
     * Normalize product code for flexible scanner matching
     */
    normalizeProductCodeLoose: function(value) {
        return this.normalizeProductCode(value).replace(/[^A-Z0-9]/g, '');
    },

    /**
     * Generate product code
     */
    generateProductCode: function(productName = '') {
        const cleanedName = (productName || 'PRD')
            .toString()
            .replace(/[^A-Za-z0-9]/g, '')
            .toUpperCase()
            .slice(0, 4) || 'PRD';

        const randomPart = Math.floor(Math.random() * 90000 + 10000).toString();
        return `${cleanedName}-${randomPart}`;
    },

    /**
     * Ensure product code is unique
     */
    ensureUniqueProductCode: function(code, productName = '', excludeProductId = '') {
        let candidate = this.normalizeProductCode(code) || this.generateProductCode(productName);
        while (this.isProductCodeTaken(candidate, excludeProductId)) {
            candidate = this.generateProductCode(productName);
        }
        return candidate;
    },

    /**
     * Check if product code already exists
     */
    isProductCodeTaken: function(code, excludeProductId = '') {
        const normalized = this.normalizeProductCode(code);
        if (!normalized) return false;

        return this.getProducts().some(product =>
            this.normalizeProductCode(product.code) === normalized && product.id !== excludeProductId
        );
    },

    /**
     * Normalize product stock value (null = unlimited)
     */
    normalizeStockValue: function(value) {
        if (value === '' || value === null || value === undefined) return null;
        const parsed = parseInt(value, 10);
        if (Number.isNaN(parsed)) return null;
        return Math.max(0, parsed);
    },

    /**
     * Normalize low stock threshold
     */
    normalizeThresholdValue: function(value) {
        const parsed = parseInt(value, 10);
        if (Number.isNaN(parsed)) return 5;
        return Math.max(0, parsed);
    },

    /**
     * Ensure product fields are consistent
     */
    sanitizeProductFields: function(product) {
        const category = (product.category || 'General').toString().trim() || 'General';
        const stock = this.normalizeStockValue(product.stock);
        const lowStockThreshold = this.normalizeThresholdValue(product.lowStockThreshold);
        let code = this.normalizeProductCode(product.code);
        if (!code) {
            code = this.generateProductCode(product.name);
        }

        return {
            ...product,
            category,
            stock,
            lowStockThreshold,
            code
        };
    },

    /**
     * Get currency symbol from settings
     */
    getCurrency: function() {
        const settings = this.getSettings();
        return settings.currency || 'GMD ';
    },

    /**
     * Get all products
     */
    getProducts: function() {
        const data = localStorage.getItem(STORAGE_KEYS.PRODUCTS);
        const products = data ? JSON.parse(data) : [];
        const usedCodes = new Set();

        const normalizedProducts = products.map(product => {
            const normalized = this.sanitizeProductFields(product);
            let code = this.normalizeProductCode(normalized.code);

            if (!code || usedCodes.has(code)) {
                code = this.generateProductCode(normalized.name);
                while (usedCodes.has(code)) {
                    code = this.generateProductCode(normalized.name);
                }
            }

            usedCodes.add(code);
            return { ...normalized, code };
        });

        const shouldPersist = normalizedProducts.length !== products.length ||
            normalizedProducts.some((product, index) => JSON.stringify(product) !== JSON.stringify(products[index]));

        if (shouldPersist) {
            this.saveProducts(normalizedProducts);
        }

        return normalizedProducts;
    },

    /**
     * Save products
     */
    saveProducts: function(products) {
        localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
    },

    /**
     * Add a new product
     */
    addProduct: function(product) {
        const products = this.getProducts();
        const normalizedProduct = this.sanitizeProductFields(product);
        normalizedProduct.code = this.ensureUniqueProductCode(normalizedProduct.code, normalizedProduct.name);

        normalizedProduct.id = this.generateId();
        normalizedProduct.createdAt = new Date().toISOString();

        products.push(normalizedProduct);
        this.saveProducts(products);
        return normalizedProduct;
    },

    /**
     * Update a product
     */
    updateProduct: function(id, updates) {
        const products = this.getProducts();
        const index = products.findIndex(p => p.id === id);

        if (index !== -1) {
            const merged = this.sanitizeProductFields({ ...products[index], ...updates });
            merged.code = this.ensureUniqueProductCode(merged.code, merged.name, id);
            products[index] = { ...merged, updatedAt: new Date().toISOString() };
            this.saveProducts(products);
            return products[index];
        }

        return null;
    },

    /**
     * Delete a product
     */
    deleteProduct: function(id) {
        const products = this.getProducts();
        const filtered = products.filter(p => p.id !== id);
        this.saveProducts(filtered);
        return filtered;
    },

    /**
     * Get product by ID
     */
    getProductById: function(id) {
        const products = this.getProducts();
        return products.find(p => p.id === id);
    },

    /**
     * Get product by code
     */
    getProductByCode: function(code) {
        const normalized = this.normalizeProductCode(code);
        if (!normalized) return null;

        const products = this.getProducts();

        const exactMatch = products.find(product => this.normalizeProductCode(product.code) === normalized);
        if (exactMatch) {
            return exactMatch;
        }

        const looseInput = this.normalizeProductCodeLoose(normalized);
        if (!looseInput) return null;

        const looseMatch = products.find(product =>
            this.normalizeProductCodeLoose(product.code) === looseInput
        );
        if (looseMatch) {
            return looseMatch;
        }

        if (looseInput.length >= 6) {
            return products.find(product => {
                const productLoose = this.normalizeProductCodeLoose(product.code);
                if (!productLoose) return false;
                return looseInput.includes(productLoose) || productLoose.includes(looseInput);
            }) || null;
        }

        return null;
    },

    /**
     * Assign/replace product code
     */
    assignProductCode: function(productId, code) {
        const product = this.getProductById(productId);
        if (!product) {
            return { success: false, error: 'Product not found', product: null };
        }

        const normalizedCode = this.normalizeProductCode(code);
        if (!normalizedCode) {
            return { success: false, error: 'Code is required', product: null };
        }

        if (this.isProductCodeTaken(normalizedCode, productId)) {
            return { success: false, error: 'Code already exists', product: null };
        }

        const updated = this.updateProduct(productId, { code: normalizedCode });
        return { success: true, error: '', product: updated };
    },

    /**
     * Check if a sale can be recorded based on stock
     */
    canRecordSale: function(productId, quantity = 1) {
        const product = this.getProductById(productId);
        if (!product) {
            return { ok: false, error: 'Product not found', product: null, quantity: 0 };
        }

        const normalizedQuantity = Math.max(1, parseInt(quantity, 10) || 1);

        if (product.stock === null) {
            return { ok: true, error: '', product, quantity: normalizedQuantity };
        }

        if (product.stock < normalizedQuantity) {
            return {
                ok: false,
                error: `Only ${product.stock} item(s) left in stock for ${product.name}`,
                product,
                quantity: normalizedQuantity
            };
        }

        return { ok: true, error: '', product, quantity: normalizedQuantity };
    },

    /**
     * Adjust product stock by delta
     */
    adjustProductStock: function(productId, delta) {
        const products = this.getProducts();
        const index = products.findIndex(product => product.id === productId);
        if (index === -1) return null;

        const product = products[index];
        if (product.stock === null) return product;

        const currentStock = parseInt(product.stock, 10) || 0;
        const nextStock = Math.max(0, currentStock + delta);

        products[index] = {
            ...product,
            stock: nextStock,
            updatedAt: new Date().toISOString()
        };

        this.saveProducts(products);
        return products[index];
    },

    /**
     * Get products currently at/under low stock threshold
     */
    getLowStockProducts: function() {
        return this.getProducts()
            .filter(product => product.stock !== null && product.stock <= product.lowStockThreshold)
            .sort((a, b) => a.stock - b.stock);
    },

    /**
     * Get all sales
     */
    getSales: function() {
        const data = localStorage.getItem(STORAGE_KEYS.SALES);
        return data ? JSON.parse(data) : [];
    },

    /**
     * Get weekly saved sales buckets
     */
    getWeeklySales: function() {
        const data = localStorage.getItem(STORAGE_KEYS.WEEKLY_SALES);
        return data ? JSON.parse(data) : {};
    },

    /**
     * Save weekly sales buckets
     */
    saveWeeklySales: function(weeklySales) {
        localStorage.setItem(STORAGE_KEYS.WEEKLY_SALES, JSON.stringify(weeklySales));
    },

    /**
     * Save sales
     */
    saveSales: function(sales) {
        localStorage.setItem(STORAGE_KEYS.SALES, JSON.stringify(sales));
    },

    /**
     * Add a new sale
     */
    addSale: function(sale) {
        const sales = this.getSales();
        const normalizedDate = sale.date || this.getLocalDateString();
        const normalizedSale = {
            ...sale,
            date: normalizedDate,
            customerName: (sale.customerName || 'Walk-in').toString().trim() || 'Walk-in'
        };

        normalizedSale.price = parseFloat(normalizedSale.price || 0);
        normalizedSale.quantity = parseInt(normalizedSale.quantity, 10) || 1;
        normalizedSale.total = parseFloat(
            normalizedSale.total || (normalizedSale.price * normalizedSale.quantity)
        );

        normalizedSale.id = this.generateId();
        normalizedSale.timestamp = Date.now();
        normalizedSale.createdAt = new Date().toISOString();

        sales.push(normalizedSale);
        this.saveSales(sales);
        this.addSaleToWeeklyBucket(normalizedSale);
        return normalizedSale;
    },

    /**
     * Record a sale for product directly (fast path for sellers)
     */
    recordProductSale: function(productId, quantity = 1, date = this.getLocalDateString(), customerName = '') {
        const check = this.canRecordSale(productId, quantity);
        if (!check.ok) {
            return { success: false, error: check.error, sale: null };
        }

        const sale = this.addSale({
            productId: check.product.id,
            productName: check.product.name,
            productCode: check.product.code || '',
            price: parseFloat(check.product.price || 0),
            quantity: check.quantity,
            total: parseFloat(check.product.price || 0) * check.quantity,
            date,
            customerName
        });

        this.adjustProductStock(check.product.id, -check.quantity);

        return {
            success: true,
            error: '',
            sale
        };
    },

    /**
     * Save sale under the matching week bucket
     */
    addSaleToWeeklyBucket: function(sale) {
        const weeklySales = this.getWeeklySales();
        const saleDate = new Date(`${sale.date}T00:00:00`);
        const weekKey = this.getWeekKey(saleDate);

        if (!Array.isArray(weeklySales[weekKey])) {
            weeklySales[weekKey] = [];
        }

        weeklySales[weekKey].push(sale);
        this.saveWeeklySales(weeklySales);
    },

    /**
     * Get all sales for current week from weekly buckets
     */
    getCurrentWeekSavedSales: function() {
        const weeklySales = this.getWeeklySales();
        const currentWeekKey = this.getWeekKey(new Date());
        return weeklySales[currentWeekKey] || [];
    },

    /**
     * Get sales by week key
     */
    getSalesByWeekKey: function(weekKey) {
        const weeklySales = this.getWeeklySales();
        return weeklySales[weekKey] || [];
    },

    /**
     * Delete sale from weekly bucket
     */
    removeSaleFromWeeklyBucket: function(saleId, saleDate) {
        if (!saleDate) return;

        const weeklySales = this.getWeeklySales();
        const weekKey = this.getWeekKey(new Date(`${saleDate}T00:00:00`));
        if (!Array.isArray(weeklySales[weekKey])) return;

        weeklySales[weekKey] = weeklySales[weekKey].filter(sale => sale.id !== saleId);
        this.saveWeeklySales(weeklySales);
    },

    /**
     * Delete a sale
     */
    deleteSale: function(id) {
        const sales = this.getSales();
        const target = sales.find(s => s.id === id);
        const filtered = sales.filter(s => s.id !== id);
        this.saveSales(filtered);

        if (target) {
            this.removeSaleFromWeeklyBucket(target.id, target.date);
            this.adjustProductStock(target.productId, parseInt(target.quantity, 10) || 0);
        }

        return filtered;
    },

    /**
     * Get sales by date range
     */
    getSalesByDateRange: function(startDate, endDate) {
        const sales = this.getSales();
        const start = new Date(startDate).setHours(0, 0, 0, 0);
        const end = new Date(endDate).setHours(23, 59, 59, 999);

        return sales.filter(sale => {
            const saleDate = new Date(sale.date).getTime();
            return saleDate >= start && saleDate <= end;
        });
    },

    /**
     * Get today's sales
     */
    getTodaySales: function() {
        const today = this.getLocalDateString();
        return this.getSales().filter(s => s.date === today);
    },

    /**
     * Get this week's sales
     */
    getWeekSales: function() {
        const today = new Date();
        const startDate = this.getLocalDateString(this.getWeekStartDate(today));
        const endDate = this.getLocalDateString(today);
        const rangeSales = this.getSalesByDateRange(startDate, endDate);

        const bucketSales = this.getCurrentWeekSavedSales();
        if (bucketSales.length === 0) {
            return rangeSales;
        }

        const merged = new Map();
        rangeSales.forEach(sale => merged.set(sale.id, sale));
        bucketSales.forEach(sale => merged.set(sale.id, sale));
        return Array.from(merged.values());
    },

    /**
     * Get this month's sales
     */
    getMonthSales: function() {
        const today = new Date();
        const startDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`;
        const endDate = this.getLocalDateString(today);
        return this.getSalesByDateRange(startDate, endDate);
    },

    /**
     * Get top customers by revenue
     */
    getTopCustomers: function(limit = 5) {
        const totals = {};

        this.getSales().forEach(sale => {
            const key = (sale.customerName || 'Walk-in').toString().trim() || 'Walk-in';
            if (!totals[key]) {
                totals[key] = { name: key, amount: 0, count: 0 };
            }

            totals[key].amount += parseFloat(sale.total || 0);
            totals[key].count += 1;
        });

        return Object.values(totals)
            .sort((a, b) => b.amount - a.amount)
            .slice(0, limit);
    },

    /**
     * Get settings
     */
    getSettings: function() {
        const data = localStorage.getItem(STORAGE_KEYS.SETTINGS);
        const parsed = data ? JSON.parse(data) : {};
        const merged = { ...this.getDefaultSettings(), ...parsed };

        merged.monthlyGoal = parseFloat(merged.monthlyGoal || 0);
        if (Number.isNaN(merged.monthlyGoal)) {
            merged.monthlyGoal = 0;
        }

        return merged;
    },

    /**
     * Save settings
     */
    saveSettings: function(settings) {
        const merged = { ...this.getDefaultSettings(), ...settings };
        merged.monthlyGoal = parseFloat(merged.monthlyGoal || 0);
        if (Number.isNaN(merged.monthlyGoal)) {
            merged.monthlyGoal = 0;
        }

        localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(merged));
    },

    /**
     * Get theme
     */
    getTheme: function() {
        return localStorage.getItem(STORAGE_KEYS.THEME) || 'light';
    },

    /**
     * Save theme
     */
    saveTheme: function(theme) {
        localStorage.setItem(STORAGE_KEYS.THEME, theme);
    },

    /**
     * Generate unique ID
     */
    generateId: function() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    },

    /**
     * Format currency
     */
    formatCurrency: function(amount) {
        const currency = this.getCurrency();
        return `${currency}${parseFloat(amount).toFixed(2)}`;
    },

    /**
     * Format date
     */
    formatDate: function(dateString) {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    },

    /**
     * Get monthly goal progress
     */
    getMonthlyGoalProgress: function() {
        const settings = this.getSettings();
        const monthSales = this.getMonthSales();
        const revenue = monthSales.reduce((sum, sale) => sum + (sale.total || 0), 0);
        const goal = parseFloat(settings.monthlyGoal || 0);

        if (goal <= 0) {
            return {
                goal: 0,
                revenue,
                progress: 0,
                remaining: 0
            };
        }

        return {
            goal,
            revenue,
            progress: Math.min(100, (revenue / goal) * 100),
            remaining: Math.max(0, goal - revenue)
        };
    },

    /**
     * Rebuild weekly buckets from all sales
     */
    rebuildWeeklySalesFromSales: function() {
        const buckets = {};

        this.getSales().forEach(sale => {
            if (!sale.date) return;
            const weekKey = this.getWeekKey(new Date(`${sale.date}T00:00:00`));

            if (!Array.isArray(buckets[weekKey])) {
                buckets[weekKey] = [];
            }

            buckets[weekKey].push(sale);
        });

        this.saveWeeklySales(buckets);
    },

    /**
     * Export all data as JSON
     */
    exportData: function() {
        const data = {
            products: this.getProducts(),
            sales: this.getSales(),
            weeklySales: this.getWeeklySales(),
            settings: this.getSettings(),
            exportDate: new Date().toISOString()
        };
        return JSON.stringify(data, null, 2);
    },

    /**
     * Import data from JSON
     */
    importData: function(jsonString) {
        try {
            const data = JSON.parse(jsonString);

            if (Array.isArray(data.products)) {
                const usedCodes = new Set();
                const normalizedProducts = data.products.map(product => {
                    const normalized = this.sanitizeProductFields(product);
                    let code = this.normalizeProductCode(normalized.code);

                    if (!code || usedCodes.has(code)) {
                        code = this.generateProductCode(normalized.name);
                        while (usedCodes.has(code)) {
                            code = this.generateProductCode(normalized.name);
                        }
                    }

                    usedCodes.add(code);
                    return { ...normalized, code };
                });
                this.saveProducts(normalizedProducts);
            }

            if (Array.isArray(data.sales)) {
                this.saveSales(data.sales);
            }

            if (data.weeklySales && typeof data.weeklySales === 'object') {
                this.saveWeeklySales(data.weeklySales);
            } else {
                this.rebuildWeeklySalesFromSales();
            }

            if (data.settings) {
                this.saveSettings(data.settings);
            }

            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    },

    /**
     * Clear all data
     */
    clearAllData: function() {
        localStorage.removeItem(STORAGE_KEYS.PRODUCTS);
        localStorage.removeItem(STORAGE_KEYS.SALES);
        localStorage.removeItem(STORAGE_KEYS.WEEKLY_SALES);
    },

    /**
     * Get statistics
     */
    getStatistics: function() {
        const products = this.getProducts();
        const sales = this.getSales();

        const today = this.getLocalDateString();
        const todaySales = sales.filter(sale => sale.date === today);
        const revenueToday = todaySales.reduce((sum, sale) => sum + (sale.total || 0), 0);

        const weekSales = this.getWeekSales();
        const revenueWeek = weekSales.reduce((sum, sale) => sum + (sale.total || 0), 0);

        const monthSales = this.getMonthSales();
        const revenueMonth = monthSales.reduce((sum, sale) => sum + (sale.total || 0), 0);

        const productSales = {};
        sales.forEach(sale => {
            if (productSales[sale.productId]) {
                productSales[sale.productId] += sale.quantity;
            } else {
                productSales[sale.productId] = sale.quantity;
            }
        });

        let bestSeller = '-';
        let maxSales = 0;

        Object.entries(productSales).forEach(([productId, qty]) => {
            if (qty > maxSales) {
                maxSales = qty;
                const product = products.find(p => p.id === productId);
                if (product) {
                    bestSeller = product.name;
                }
            }
        });

        const topCustomer = this.getTopCustomers(1)[0]?.name || '-';
        const goal = this.getMonthlyGoalProgress();

        return {
            totalProducts: products.length,
            totalSales: sales.length,
            revenueToday,
            revenueWeek,
            revenueMonth,
            bestSeller,
            lowStockCount: this.getLowStockProducts().length,
            topCustomer,
            monthlyGoal: goal.goal,
            monthlyGoalProgress: goal.progress,
            monthlyGoalRemaining: goal.remaining
        };
    },

    /**
     * Get chart data for daily sales
     */
    getDailySalesData: function(days = 30) {
        const sales = this.getSales();
        const labels = [];
        const data = [];

        for (let i = days - 1; i >= 0; i--) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            const dateStr = this.getLocalDateString(date);

            labels.push(date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));

            const daySales = sales.filter(sale => sale.date === dateStr);
            data.push(daySales.reduce((sum, sale) => sum + (sale.total || 0), 0));
        }

        return { labels, data };
    },

    /**
     * Get weekly revenue data
     */
    getWeeklyRevenueData: function() {
        const sales = this.getSales();
        const labels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const data = [0, 0, 0, 0, 0, 0, 0];

        const weekStart = this.getWeekStartDate(new Date());
        const todayEnd = new Date();
        todayEnd.setHours(23, 59, 59, 999);

        sales.forEach(sale => {
            const saleDate = new Date(`${sale.date}T00:00:00`);
            if (saleDate >= weekStart && saleDate <= todayEnd) {
                const dayOfWeek = saleDate.getDay();
                data[dayOfWeek] += sale.total || 0;
            }
        });

        return { labels, data };
    },

    /**
     * Get product distribution data
     */
    getProductDistribution: function() {
        const sales = this.getSales();
        const products = this.getProducts();

        const productTotals = {};

        sales.forEach(sale => {
            if (productTotals[sale.productId]) {
                productTotals[sale.productId] += sale.quantity;
            } else {
                productTotals[sale.productId] = sale.quantity;
            }
        });

        const labels = [];
        const data = [];
        const colors = [
            '#4f46e5', '#10b981', '#f59e0b', '#ef4444',
            '#8b5cf6', '#ec4899', '#3b82f6', '#14b8a6'
        ];

        Object.entries(productTotals).forEach(([productId, qty]) => {
            const product = products.find(p => p.id === productId);
            if (product) {
                labels.push(product.name);
                data.push(qty);
            }
        });

        return {
            labels: labels.length ? labels : ['No Data'],
            data: data.length ? data : [1],
            colors: labels.length ? colors.slice(0, labels.length) : ['#e2e8f0']
        };
    }
};

// Make AppStorage available globally
window.AppStorage = AppStorage;
