/**
 * SmartSales Pro - Products Module
 * Handles all product-related functionality
 */

const ProductsModule = {
    currentSearchTerm: '',
    currentSortBy: 'name',
    currentCategoryFilter: 'all',

    /**
     * Initialize products module
     */
    init: function() {
        this.renderCategoryFilterOptions();
        this.renderProducts();
        this.setupEventListeners();
    },

    /**
     * Setup event listeners
     */
    setupEventListeners: function() {
        // Search
        const searchInput = document.getElementById('productSearch');
        if (searchInput) {
            searchInput.addEventListener('input', this.debounce(() => {
                this.currentSearchTerm = searchInput.value.trim();
                this.renderProducts();
            }, 300));
        }

        // Sort
        const sortSelect = document.getElementById('productSort');
        if (sortSelect) {
            sortSelect.addEventListener('change', () => {
                this.currentSortBy = sortSelect.value;
                this.renderProducts();
            });
        }

        // Category filter
        const categoryFilter = document.getElementById('productCategoryFilter');
        if (categoryFilter) {
            categoryFilter.addEventListener('change', () => {
                this.currentCategoryFilter = categoryFilter.value;
                this.renderProducts();
            });
        }

        // Add Product Button
        const addBtn = document.getElementById('addProductBtn');
        if (addBtn) {
            addBtn.addEventListener('click', () => {
                this.openProductModal();
            });
        }

        // Quick add button
        const quickAddBtn = document.getElementById('quickAddProductBtn');
        if (quickAddBtn) {
            quickAddBtn.addEventListener('click', () => {
                this.quickAddProduct();
            });
        }

        // Enter in quick add inputs
        ['quickProductName', 'quickProductPrice', 'quickProductCategory', 'quickProductStock', 'quickProductCode'].forEach(id => {
            const input = document.getElementById(id);
            if (!input) return;

            input.addEventListener('keydown', (event) => {
                if (event.key === 'Enter') {
                    event.preventDefault();
                    this.quickAddProduct();
                }
            });
        });

        // CSV import
        const importBtn = document.getElementById('importProductsCsvBtn');
        const importInput = document.getElementById('importProductsCsvInput');

        if (importBtn && importInput) {
            importBtn.addEventListener('click', () => importInput.click());
            importInput.addEventListener('change', (event) => this.importProductsFromCSV(event));
        }

        // Generate product code in modal
        const generateCodeBtn = document.getElementById('generateProductCodeBtn');
        if (generateCodeBtn) {
            generateCodeBtn.addEventListener('click', () => this.generateProductCodeForModal());
        }
    },

    /**
     * Generate a unique code for the product modal input
     */
    generateProductCodeForModal: function() {
        const codeInput = document.getElementById('productCode');
        const nameInput = document.getElementById('productName');
        const productId = document.getElementById('productId')?.value || '';

        if (!codeInput) return;

        const currentName = (nameInput?.value || '').trim();
        const generated = AppStorage.ensureUniqueProductCode('', currentName, productId);
        codeInput.value = generated;
        this.showError('productCodeError', '');
    },

    /**
     * Get list of categories
     */
    getCategoryList: function() {
        const categories = AppStorage.getProducts()
            .map(product => (product.category || 'General').trim())
            .filter(Boolean);

        return [...new Set(categories)].sort((a, b) => a.localeCompare(b));
    },

    /**
     * Render category filter options
     */
    renderCategoryFilterOptions: function() {
        const select = document.getElementById('productCategoryFilter');
        if (!select) return;

        const currentValue = this.currentCategoryFilter || 'all';
        const categories = this.getCategoryList();

        select.innerHTML = '<option value="all">All Categories</option>';
        categories.forEach(category => {
            select.innerHTML += `<option value="${this.escapeHtml(category)}">${this.escapeHtml(category)}</option>`;
        });

        if (Array.from(select.options).some(option => option.value === currentValue)) {
            select.value = currentValue;
        } else {
            this.currentCategoryFilter = 'all';
            select.value = 'all';
        }
    },

    /**
     * Get filtered and sorted products
     */
    getFilteredProducts: function(
        searchTerm = this.currentSearchTerm,
        sortBy = this.currentSortBy,
        categoryFilter = this.currentCategoryFilter
    ) {
        let products = AppStorage.getProducts();

        // Search
        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            products = products.filter(product =>
                product.name.toLowerCase().includes(term) ||
                (product.description && product.description.toLowerCase().includes(term)) ||
                (product.category && product.category.toLowerCase().includes(term)) ||
                (product.code && product.code.toLowerCase().includes(term))
            );
        }

        // Category filter
        if (categoryFilter && categoryFilter !== 'all') {
            const selected = categoryFilter.toLowerCase();
            products = products.filter(product => (product.category || 'General').toLowerCase() === selected);
        }

        // Sort
        switch (sortBy) {
            case 'name':
                products.sort((a, b) => a.name.localeCompare(b.name));
                break;
            case 'price-asc':
                products.sort((a, b) => (a.price || 0) - (b.price || 0));
                break;
            case 'price-desc':
                products.sort((a, b) => (b.price || 0) - (a.price || 0));
                break;
            case 'date':
                products.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
                break;
            case 'stock-low':
                products.sort((a, b) => {
                    const aStock = a.stock === null ? Number.MAX_SAFE_INTEGER : a.stock;
                    const bStock = b.stock === null ? Number.MAX_SAFE_INTEGER : b.stock;
                    return aStock - bStock;
                });
                break;
            default:
                products.sort((a, b) => a.name.localeCompare(b.name));
                break;
        }

        return products;
    },

    /**
     * Render stock label for a product
     */
    getStockMeta: function(product) {
        if (product.stock === null) {
            return {
                text: 'Stock not tracked',
                className: 'stock-untracked'
            };
        }

        if (product.stock <= product.lowStockThreshold) {
            return {
                text: `${product.stock} left (Low stock)`,
                className: 'stock-low'
            };
        }

        return {
            text: `${product.stock} in stock`,
            className: 'stock-ok'
        };
    },

    /**
     * Render products grid
     */
    renderProducts: function(
        searchTerm = this.currentSearchTerm,
        sortBy = this.currentSortBy,
        categoryFilter = this.currentCategoryFilter
    ) {
        this.currentSearchTerm = searchTerm ?? '';
        this.currentSortBy = sortBy ?? 'name';
        this.currentCategoryFilter = categoryFilter ?? 'all';

        const grid = document.getElementById('productsGrid');
        const emptyState = document.getElementById('productsEmpty');

        if (!grid) return;

        this.renderCategoryFilterOptions();

        const products = this.getFilteredProducts(this.currentSearchTerm, this.currentSortBy, this.currentCategoryFilter);
        const currency = AppStorage.getCurrency();

        if (products.length === 0) {
            grid.innerHTML = '';
            if (emptyState) emptyState.classList.add('visible');
            this.updateTotalProducts();
            return;
        }

        if (emptyState) emptyState.classList.remove('visible');

        grid.innerHTML = products.map(product => {
            const stockMeta = this.getStockMeta(product);
            const category = product.category || 'General';
            const description = product.description
                ? this.escapeHtml(product.description.substring(0, 70)) + (product.description.length > 70 ? '...' : '')
                : 'No description';

            return `
                <div class="product-card ${stockMeta.className}" data-id="${product.id}">
                    <div class="product-card-header">
                        <div class="product-icon">
                            <i class="fas fa-box"></i>
                        </div>
                        <span class="product-category">${this.escapeHtml(category)}</span>
                    </div>
                    <h4>${this.escapeHtml(product.name)}</h4>
                    <div class="product-price">${currency}${parseFloat(product.price || 0).toFixed(2)}</div>
                    <div class="product-stock ${stockMeta.className}">${this.escapeHtml(stockMeta.text)}</div>
                    <div class="product-code">Code: <strong>${this.escapeHtml(product.code || '-')}</strong></div>
                    <div class="product-meta">${description}</div>
                    <div class="product-actions">
                        <button class="btn btn-secondary btn-sm" onclick="ProductsModule.editProduct('${product.id}')">
                            <i class="fas fa-edit"></i> Edit
                        </button>
                        <button class="btn btn-secondary btn-sm" onclick="ProductsModule.duplicateProduct('${product.id}')">
                            <i class="fas fa-clone"></i> Copy
                        </button>
                        <button class="btn btn-danger btn-sm" onclick="ProductsModule.deleteProduct('${product.id}')">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
            `;
        }).join('');

        this.updateTotalProducts();
    },

    /**
     * Update total products counter
     */
    updateTotalProducts: function() {
        const totalProductsEl = document.getElementById('totalProducts');
        if (totalProductsEl) {
            totalProductsEl.textContent = AppStorage.getProducts().length;
        }
    },

    /**
     * Quick add product from inline form
     */
    quickAddProduct: function() {
        const nameInput = document.getElementById('quickProductName');
        const priceInput = document.getElementById('quickProductPrice');
        const categoryInput = document.getElementById('quickProductCategory');
        const stockInput = document.getElementById('quickProductStock');
        const codeInput = document.getElementById('quickProductCode');

        if (!nameInput || !priceInput || !categoryInput || !stockInput || !codeInput) return;

        const name = nameInput.value.trim();
        const price = parseFloat(priceInput.value);
        const category = categoryInput.value.trim() || 'General';
        const code = codeInput.value.trim().toUpperCase();

        if (!name) {
            App.showToast('Quick add: product name is required', 'warning');
            return;
        }

        if (Number.isNaN(price) || price < 0) {
            App.showToast('Quick add: enter a valid price', 'warning');
            return;
        }

        if (code && AppStorage.isProductCodeTaken(code)) {
            App.showToast('Quick add: product code already exists', 'warning');
            return;
        }

        let stock = null;
        if (stockInput.value.trim() !== '') {
            const parsedStock = parseInt(stockInput.value, 10);
            if (Number.isNaN(parsedStock) || parsedStock < 0) {
                App.showToast('Quick add: stock must be 0 or more', 'warning');
                return;
            }
            stock = parsedStock;
        }

        AppStorage.addProduct({
            name,
            price,
            description: '',
            category,
            stock,
            code,
            lowStockThreshold: 5
        });

        nameInput.value = '';
        priceInput.value = '';
        categoryInput.value = '';
        stockInput.value = '';
        codeInput.value = '';

        this.renderProducts();

        if (typeof SalesModule !== 'undefined') {
            SalesModule.populateProductDropdown();
        }

        if (typeof App !== 'undefined' && App.updateDashboard) {
            App.updateDashboard();
        }

        App.showToast('Product added from Quick Add', 'success');
    },

    /**
     * Parse one CSV line with quote support
     */
    parseCsvLine: function(line) {
        const cells = [];
        let current = '';
        let inQuotes = false;

        for (let i = 0; i < line.length; i++) {
            const char = line[i];
            const nextChar = line[i + 1];

            if (char === '"') {
                if (inQuotes && nextChar === '"') {
                    current += '"';
                    i++;
                } else {
                    inQuotes = !inQuotes;
                }
                continue;
            }

            if (char === ',' && !inQuotes) {
                cells.push(current.trim());
                current = '';
                continue;
            }

            current += char;
        }

        cells.push(current.trim());
        return cells;
    },

    /**
     * Import products from CSV
     * Format: name,price,category,stock,description,code
     */
    importProductsFromCSV: function(event) {
        const file = event.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (loadEvent) => {
            const text = String(loadEvent.target?.result || '');
            const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);

            if (lines.length === 0) {
                App.showToast('CSV is empty', 'warning');
                event.target.value = '';
                return;
            }

            let startIndex = 0;
            const firstCells = this.parseCsvLine(lines[0]).map(cell => cell.toLowerCase());
            if (firstCells.includes('name') && firstCells.includes('price')) {
                startIndex = 1;
            }

            let importedCount = 0;

            for (let i = startIndex; i < lines.length; i++) {
                const cells = this.parseCsvLine(lines[i]);
                const [nameCell, priceCell, categoryCell, stockCell, descriptionCell, codeCell] = cells;

                const name = (nameCell || '').trim();
                const price = parseFloat(priceCell);
                const category = (categoryCell || 'General').trim() || 'General';
                const description = (descriptionCell || '').trim();
                let code = (codeCell || '').trim().toUpperCase();

                if (!name || Number.isNaN(price) || price < 0) {
                    continue;
                }

                let stock = null;
                if ((stockCell || '').trim() !== '') {
                    const parsedStock = parseInt(stockCell, 10);
                    stock = Number.isNaN(parsedStock) || parsedStock < 0 ? null : parsedStock;
                }

                if (code && AppStorage.isProductCodeTaken(code)) {
                    code = '';
                }

                AppStorage.addProduct({
                    name,
                    price,
                    description,
                    category,
                    stock,
                    code,
                    lowStockThreshold: 5
                });

                importedCount++;
            }

            this.renderProducts();

            if (typeof SalesModule !== 'undefined') {
                SalesModule.populateProductDropdown();
            }

            if (typeof App !== 'undefined' && App.updateDashboard) {
                App.updateDashboard();
            }

            if (importedCount > 0) {
                App.showToast(`Imported ${importedCount} product(s) from CSV`, 'success');
            } else {
                App.showToast('No valid product rows found in CSV', 'warning');
            }

            event.target.value = '';
        };

        reader.readAsText(file);
    },

    /**
     * Duplicate product
     */
    duplicateProduct: function(id) {
        const source = AppStorage.getProductById(id);
        if (!source) return;

        const products = AppStorage.getProducts();
        const baseName = `${source.name} (Copy)`;
        let nextName = baseName;
        let copyIndex = 2;

        while (products.some(product => product.name === nextName)) {
            nextName = `${baseName} ${copyIndex}`;
            copyIndex++;
        }

        AppStorage.addProduct({
            name: nextName,
            price: source.price,
            description: source.description || '',
            category: source.category || 'General',
            stock: source.stock,
            lowStockThreshold: source.lowStockThreshold ?? 5
        });

        this.renderProducts();

        if (typeof SalesModule !== 'undefined') {
            SalesModule.populateProductDropdown();
        }

        if (typeof App !== 'undefined' && App.updateDashboard) {
            App.updateDashboard();
        }

        App.showToast('Product duplicated successfully', 'success');
    },

    /**
     * Open product modal for adding/editing
     */
    openProductModal: function(product = null) {
        const modal = document.getElementById('productModal');
        const title = document.getElementById('productModalTitle');
        const form = document.getElementById('productForm');

        if (!modal || !title || !form) return;

        // Reset form
        form.reset();
        document.getElementById('productId').value = '';

        // Defaults for optional fields
        const categoryInput = document.getElementById('productCategory');
        const stockInput = document.getElementById('productStock');
        const thresholdInput = document.getElementById('lowStockThreshold');
        const codeInput = document.getElementById('productCode');

        if (categoryInput) categoryInput.value = 'General';
        if (stockInput) stockInput.value = '';
        if (thresholdInput) thresholdInput.value = '5';
        if (codeInput) codeInput.value = '';

        // Clear errors
        this.clearErrors();

        // Set title
        title.textContent = product ? 'Edit Product' : 'Add Product';

        // If editing, populate form
        if (product) {
            document.getElementById('productId').value = product.id;
            document.getElementById('productName').value = product.name;
            document.getElementById('productPrice').value = product.price;
            document.getElementById('productDescription').value = product.description || '';

            if (categoryInput) categoryInput.value = product.category || 'General';
            if (stockInput) stockInput.value = product.stock === null ? '' : product.stock;
            if (thresholdInput) thresholdInput.value = product.lowStockThreshold ?? 5;
            if (codeInput) codeInput.value = product.code || '';
        }

        // Show modal
        modal.classList.add('active');
    },

    /**
     * Save product (add or update)
     */
    saveProduct: function() {
        this.clearErrors();

        const id = document.getElementById('productId').value;
        const name = document.getElementById('productName').value.trim();
        const price = parseFloat(document.getElementById('productPrice').value);
        const description = document.getElementById('productDescription').value.trim();
        const category = (document.getElementById('productCategory')?.value || 'General').trim() || 'General';
        const productCode = (document.getElementById('productCode')?.value || '').trim().toUpperCase();

        const rawStock = document.getElementById('productStock')?.value ?? '';
        const rawThreshold = document.getElementById('lowStockThreshold')?.value ?? '5';

        const stock = rawStock === '' ? null : parseInt(rawStock, 10);
        const lowStockThreshold = rawThreshold === '' ? 5 : parseInt(rawThreshold, 10);

        // Validation
        let hasError = false;

        if (!name) {
            this.showError('productNameError', 'Product name is required');
            hasError = true;
        }

        if (Number.isNaN(price) || price < 0) {
            this.showError('productPriceError', 'Please enter a valid price');
            hasError = true;
        }

        if (rawStock !== '' && (Number.isNaN(stock) || stock < 0)) {
            this.showError('productStockError', 'Stock must be 0 or more, or leave blank');
            hasError = true;
        }

        if (Number.isNaN(lowStockThreshold) || lowStockThreshold < 0) {
            this.showError('lowStockThresholdError', 'Low stock threshold must be 0 or more');
            hasError = true;
        }

        if (productCode && AppStorage.isProductCodeTaken(productCode, id)) {
            this.showError('productCodeError', 'This code is already in use');
            hasError = true;
        }

        if (hasError) return;

        const payload = {
            name,
            price,
            description,
            category,
            stock,
            code: productCode,
            lowStockThreshold
        };

        if (id) {
            // Update existing
            AppStorage.updateProduct(id, payload);
            App.showToast('Product updated successfully', 'success');
        } else {
            // Add new
            AppStorage.addProduct(payload);
            App.showToast('Product added successfully', 'success');
        }

        // Close modal and refresh
        this.closeProductModal();
        this.renderProducts();

        // Refresh dependent modules
        if (typeof SalesModule !== 'undefined') {
            SalesModule.populateProductDropdown();
        }

        if (typeof App !== 'undefined' && App.updateDashboard) {
            App.updateDashboard();
        }
    },

    /**
     * Edit product
     */
    editProduct: function(id) {
        const product = AppStorage.getProductById(id);
        if (product) {
            this.openProductModal(product);
        }
    },

    /**
     * Delete product
     */
    deleteProduct: function(id) {
        const product = AppStorage.getProductById(id);
        if (!product) return;

        App.showConfirm(
            'Delete Product',
            `Are you sure you want to delete "${product.name}"? This action cannot be undone.`,
            () => {
                AppStorage.deleteProduct(id);
                this.renderProducts();
                App.showToast('Product deleted successfully', 'success');

                // Update sales product dropdown
                if (typeof SalesModule !== 'undefined') {
                    SalesModule.populateProductDropdown();
                }

                if (typeof App !== 'undefined' && App.updateDashboard) {
                    App.updateDashboard();
                }
            }
        );
    },

    /**
     * Close product modal
     */
    closeProductModal: function() {
        const modal = document.getElementById('productModal');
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
        document.querySelectorAll('#productForm .error-message').forEach(el => {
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

// Make ProductsModule and key actions available globally
window.ProductsModule = ProductsModule;
window.saveProduct = function() {
    ProductsModule.saveProduct();
};
