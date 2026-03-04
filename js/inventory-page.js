/**
 * SmartSales Pro - Inventory Page
 */

const InventoryPage = {
    state: {
        filter: 'all',
        query: ''
    },

    init: function() {
        this.applyTheme();
        this.bindEvents();
        this.render();
    },

    applyTheme: function() {
        const savedTheme = AppStorage.getTheme();

        if (savedTheme === 'auto') {
            const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
            document.body.dataset.theme = prefersDark ? 'dark' : 'light';
            return;
        }

        document.body.dataset.theme = savedTheme;
    },

    toggleTheme: function() {
        const current = document.body.dataset.theme === 'dark' ? 'dark' : 'light';
        const next = current === 'dark' ? 'light' : 'dark';
        document.body.dataset.theme = next;
        AppStorage.saveTheme(next);
    },

    bindEvents: function() {
        const search = document.getElementById('inventorySearch');
        if (search) {
            search.addEventListener('input', (event) => {
                this.state.query = event.target.value.trim().toLowerCase();
                this.render();
            });
        }

        document.querySelectorAll('.chip[data-filter]').forEach(chip => {
            chip.addEventListener('click', () => {
                this.state.filter = chip.dataset.filter;
                document.querySelectorAll('.chip[data-filter]').forEach(item => {
                    item.classList.toggle('active', item.dataset.filter === this.state.filter);
                });
                this.render();
            });
        });

        const refreshBtn = document.getElementById('inventoryRefresh');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', () => this.render());
        }

        const themeBtn = document.getElementById('themeBtn');
        if (themeBtn) {
            themeBtn.addEventListener('click', () => this.toggleTheme());
        }
    },

    getFilteredProducts: function() {
        const products = AppStorage.getProducts();

        return products.filter(product => {
            const matchesQuery = !this.state.query ||
                product.name.toLowerCase().includes(this.state.query) ||
                (product.category || '').toLowerCase().includes(this.state.query);

            if (!matchesQuery) return false;

            if (this.state.filter === 'low') {
                return product.stock !== null && product.stock <= product.lowStockThreshold;
            }

            if (this.state.filter === 'tracked') {
                return product.stock !== null;
            }

            if (this.state.filter === 'untracked') {
                return product.stock === null;
            }

            return true;
        });
    },

    renderStats: function(products) {
        const tracked = products.filter(product => product.stock !== null);
        const lowStock = tracked.filter(product => product.stock <= product.lowStockThreshold);

        document.getElementById('statTotalProducts').textContent = products.length;
        document.getElementById('statTracked').textContent = tracked.length;
        document.getElementById('statLow').textContent = lowStock.length;
        document.getElementById('statUntracked').textContent = products.length - tracked.length;
    },

    stockTag: function(product) {
        if (product.stock === null) {
            return '<span class="tag muted">Not tracked</span>';
        }

        if (product.stock <= product.lowStockThreshold) {
            return `<span class="tag low">Low: ${product.stock}</span>`;
        }

        return `<span class="tag ok">${product.stock} in stock</span>`;
    },

    renderTable: function(products) {
        const tbody = document.getElementById('inventoryTableBody');
        const currency = AppStorage.getCurrency();

        if (products.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="empty">No products match this filter.</td></tr>';
            return;
        }

        tbody.innerHTML = products.map(product => {
            const stockControl = product.stock === null
                ? `<button class="btn btn-secondary" onclick="InventoryPage.enableTracking('${product.id}')">Track</button>`
                : `
                    <div class="inline-actions">
                        <button class="icon-btn" onclick="InventoryPage.adjustStock('${product.id}', -1)">-</button>
                        <input id="stock-input-${product.id}" class="input small-input" type="number" min="0" value="${product.stock}">
                        <button class="icon-btn" onclick="InventoryPage.adjustStock('${product.id}', 1)">+</button>
                        <button class="btn btn-secondary" onclick="InventoryPage.setStock('${product.id}')">Set</button>
                    </div>
                `;

            return `
                <tr>
                    <td>${this.escapeHtml(product.name)}</td>
                    <td>${this.escapeHtml(product.category || 'General')}</td>
                    <td>${currency}${parseFloat(product.price || 0).toFixed(2)}</td>
                    <td>${this.stockTag(product)}</td>
                    <td>${product.lowStockThreshold}</td>
                    <td>${stockControl}</td>
                    <td>
                        <button class="btn btn-secondary" onclick="InventoryPage.disableTracking('${product.id}')">Unlimited</button>
                    </td>
                </tr>
            `;
        }).join('');
    },

    adjustStock: function(productId, delta) {
        const product = AppStorage.getProductById(productId);
        if (!product) return;

        if (product.stock === null) {
            AppStorage.updateProduct(productId, { stock: Math.max(0, delta) });
        } else {
            AppStorage.adjustProductStock(productId, delta);
        }

        this.render();
    },

    setStock: function(productId) {
        const input = document.getElementById(`stock-input-${productId}`);
        if (!input) return;

        const stock = parseInt(input.value, 10);
        if (Number.isNaN(stock) || stock < 0) {
            this.showMessage('Stock must be 0 or more.', 'error');
            return;
        }

        AppStorage.updateProduct(productId, { stock });
        this.showMessage('Stock updated.', 'success');
        this.render();
    },

    enableTracking: function(productId) {
        AppStorage.updateProduct(productId, { stock: 0, lowStockThreshold: 5 });
        this.showMessage('Stock tracking enabled.', 'success');
        this.render();
    },

    disableTracking: function(productId) {
        AppStorage.updateProduct(productId, { stock: null });
        this.showMessage('Stock set to unlimited.', 'success');
        this.render();
    },

    showMessage: function(message, type = 'success') {
        const el = document.getElementById('pageMessage');
        if (!el) return;

        el.textContent = message;
        el.style.color = type === 'error' ? '#ef4444' : '#10b981';

        clearTimeout(this.messageTimer);
        this.messageTimer = setTimeout(() => {
            el.textContent = '';
        }, 2200);
    },

    escapeHtml: function(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    },

    render: function() {
        const allProducts = AppStorage.getProducts();
        const filteredProducts = this.getFilteredProducts();

        this.renderStats(allProducts);
        this.renderTable(filteredProducts);
    }
};

window.InventoryPage = InventoryPage;

document.addEventListener('DOMContentLoaded', () => {
    InventoryPage.init();
});
