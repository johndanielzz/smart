/**
 * SmartSales Pro - Code Center Page
 */

const CodePage = {
    state: {
        filter: 'all',
        query: ''
    },
    messageTimer: null,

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
        this.render();
    },

    bindEvents: function() {
        const searchInput = document.getElementById('codeSearchInput');
        if (searchInput) {
            searchInput.addEventListener('input', (event) => {
                this.state.query = (event.target.value || '').trim().toLowerCase();
                this.render();
            });
        }

        document.querySelectorAll('.chip[data-filter]').forEach(chip => {
            chip.addEventListener('click', () => {
                this.state.filter = chip.dataset.filter || 'all';
                document.querySelectorAll('.chip[data-filter]').forEach(item => {
                    item.classList.toggle('active', item.dataset.filter === this.state.filter);
                });
                this.render();
            });
        });

        const refreshBtn = document.getElementById('codeRefreshBtn');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', () => this.render());
        }

        const themeBtn = document.getElementById('themeBtn');
        if (themeBtn) {
            themeBtn.addEventListener('click', () => this.toggleTheme());
        }

        const generateMissingBtn = document.getElementById('generateMissingCodesBtn');
        if (generateMissingBtn) {
            generateMissingBtn.addEventListener('click', () => this.generateMissingCodes());
        }

        const printCodesBtn = document.getElementById('printCodesBtn');
        if (printCodesBtn) {
            printCodesBtn.addEventListener('click', () => this.printAllCodes());
        }

        const exportCodesCsvBtn = document.getElementById('exportCodesCsvBtn');
        if (exportCodesCsvBtn) {
            exportCodesCsvBtn.addEventListener('click', () => this.exportCodesCSV());
        }

        const grid = document.getElementById('codeGrid');
        if (grid) {
            grid.addEventListener('click', (event) => this.handleGridClick(event));
            grid.addEventListener('keydown', (event) => this.handleGridKeydown(event));
        }
    },

    getProducts: function() {
        return AppStorage.getProducts().sort((a, b) => a.name.localeCompare(b.name));
    },

    getFilteredProducts: function(products = this.getProducts()) {
        const query = this.state.query;

        return products.filter(product => {
            const code = AppStorage.normalizeProductCode(product.code || '');
            const category = (product.category || 'General').toLowerCase();
            const name = (product.name || '').toLowerCase();

            const matchesQuery = !query ||
                name.includes(query) ||
                category.includes(query) ||
                code.toLowerCase().includes(query);

            if (!matchesQuery) return false;

            if (this.state.filter === 'with-code') {
                return Boolean(code);
            }

            if (this.state.filter === 'missing-code') {
                return !code;
            }

            return true;
        });
    },

    render: function() {
        const allProducts = this.getProducts();
        const filteredProducts = this.getFilteredProducts(allProducts);

        this.renderStats(allProducts);
        this.renderGrid(filteredProducts);
    },

    renderStats: function(products) {
        const withCodes = products.filter(product => AppStorage.normalizeProductCode(product.code)).length;
        const missing = products.length - withCodes;
        const readyToScan = products.filter(product =>
            AppStorage.normalizeProductCode(product.code) &&
            (product.stock === null || product.stock > 0)
        ).length;

        const totalEl = document.getElementById('statCodeTotalProducts');
        const withCodesEl = document.getElementById('statCodeWithCodes');
        const missingEl = document.getElementById('statCodeMissing');
        const readyEl = document.getElementById('statCodeReady');

        if (totalEl) totalEl.textContent = products.length;
        if (withCodesEl) withCodesEl.textContent = withCodes;
        if (missingEl) missingEl.textContent = missing;
        if (readyEl) readyEl.textContent = readyToScan;
    },

    renderGrid: function(products) {
        const grid = document.getElementById('codeGrid');
        if (!grid) return;

        const currency = AppStorage.getCurrency();

        if (products.length === 0) {
            grid.innerHTML = '<div class="empty">No products match this filter.</div>';
            return;
        }

        grid.innerHTML = products.map(product => this.createCodeCard(product, currency)).join('');
        this.renderBarcodes();
    },

    createCodeCard: function(product, currency) {
        const code = AppStorage.normalizeProductCode(product.code || '');
        const lowStock = product.stock !== null && product.stock <= product.lowStockThreshold;
        const stockLabel = product.stock === null
            ? 'Unlimited stock'
            : lowStock
                ? `${product.stock} in stock (Low)`
                : `${product.stock} in stock`;

        return `
            <article class="code-card" data-product-id="${product.id}">
                <h4>${this.escapeHtml(product.name)}</h4>
                <p class="code-meta">
                    ${this.escapeHtml(product.category || 'General')} | ${currency}${parseFloat(product.price || 0).toFixed(2)} | ${this.escapeHtml(stockLabel)}
                </p>
                <div class="code-row">
                    <input type="text" class="input code-input" value="${this.escapeAttr(code)}" placeholder="Type product code">
                    <button class="btn btn-secondary" data-action="save">Save</button>
                    <button class="btn btn-secondary" data-action="auto">Auto</button>
                </div>
                <div class="code-row">
                    <button class="btn btn-secondary" data-action="copy" ${code ? '' : 'disabled'}>Copy</button>
                    <button class="btn btn-secondary" data-action="download" ${code ? '' : 'disabled'}>Download</button>
                    <button class="btn btn-secondary" data-action="print-one" ${code ? '' : 'disabled'}>Print</button>
                    <span class="muted code-current">${code ? `Current: ${this.escapeHtml(code)}` : 'No code assigned yet'}</span>
                </div>
                <div class="barcode-wrap">
                    ${code ? `<svg class="barcode-svg" data-code="${this.escapeAttr(code)}"></svg>` : '<span class="muted">Generate or save a code first.</span>'}
                </div>
            </article>
        `;
    },

    renderBarcodes: function() {
        if (typeof JsBarcode === 'undefined') {
            this.showMessage('Barcode library is not available right now.', 'error', 3500);
            return;
        }

        document.querySelectorAll('#codeGrid .barcode-svg[data-code]').forEach(svg => {
            const code = svg.dataset.code || '';

            try {
                JsBarcode(svg, code, {
                    format: 'CODE128',
                    width: 1.7,
                    height: 52,
                    displayValue: true,
                    margin: 0,
                    fontSize: 13,
                    textMargin: 2
                });
            } catch (error) {
                svg.replaceWith(this.createBarcodeFallback(code));
                console.warn('Barcode render failed:', error);
            }
        });
    },

    createBarcodeFallback: function(code) {
        const span = document.createElement('span');
        span.className = 'muted';
        span.textContent = code || 'Invalid barcode value';
        return span;
    },

    handleGridClick: function(event) {
        const button = event.target.closest('button[data-action]');
        if (!button) return;

        const card = button.closest('.code-card[data-product-id]');
        if (!card) return;

        const productId = card.dataset.productId;
        const action = button.dataset.action;

        if (action === 'save') {
            const input = card.querySelector('.code-input');
            this.saveCode(productId, input?.value || '');
            return;
        }

        if (action === 'auto') {
            this.autoGenerateCode(productId);
            return;
        }

        if (action === 'copy') {
            this.copyCode(productId);
            return;
        }

        if (action === 'download') {
            this.downloadCodeImage(productId, card);
            return;
        }

        if (action === 'print-one') {
            this.printSingleCode(productId);
        }
    },

    handleGridKeydown: function(event) {
        if (event.key !== 'Enter') return;

        const input = event.target.closest('.code-input');
        if (!input) return;

        event.preventDefault();
        const card = input.closest('.code-card[data-product-id]');
        if (!card) return;

        this.saveCode(card.dataset.productId, input.value || '');
    },

    saveCode: function(productId, rawCode) {
        const code = AppStorage.normalizeProductCode(rawCode);
        if (!code) {
            this.showMessage('Code is required before saving.', 'error');
            return;
        }

        const result = AppStorage.assignProductCode(productId, code);
        if (!result.success) {
            this.showMessage(result.error || 'Unable to save code.', 'error');
            return;
        }

        this.showMessage(`Code saved for ${result.product.name}.`, 'success');
        this.render();
    },

    autoGenerateCode: function(productId) {
        const product = AppStorage.getProductById(productId);
        if (!product) {
            this.showMessage('Product not found.', 'error');
            return;
        }

        const code = AppStorage.ensureUniqueProductCode('', product.name, product.id);
        const result = AppStorage.assignProductCode(product.id, code);
        if (!result.success) {
            this.showMessage(result.error || 'Unable to generate code.', 'error');
            return;
        }

        this.showMessage(`New code generated for ${product.name}.`, 'success');
        this.render();
    },

    generateMissingCodes: function() {
        const products = this.getProducts();
        let updated = 0;

        products.forEach(product => {
            if (AppStorage.normalizeProductCode(product.code)) return;

            const code = AppStorage.ensureUniqueProductCode('', product.name, product.id);
            const result = AppStorage.assignProductCode(product.id, code);
            if (result.success) {
                updated += 1;
            }
        });

        if (updated === 0) {
            this.showMessage('All products already have codes.', 'info');
            return;
        }

        this.showMessage(`Generated ${updated} missing product code(s).`, 'success');
        this.render();
    },

    copyCode: async function(productId) {
        const product = AppStorage.getProductById(productId);
        const code = AppStorage.normalizeProductCode(product?.code || '');

        if (!product || !code) {
            this.showMessage('No code available to copy for this product.', 'error');
            return;
        }

        const copied = await this.copyText(code);
        if (!copied) {
            this.showMessage('Could not copy code automatically. Copy it manually from the input.', 'error', 4000);
            return;
        }

        this.showMessage(`Copied code ${code} to clipboard.`, 'success');
    },

    copyText: async function(text) {
        if (navigator.clipboard && window.isSecureContext) {
            try {
                await navigator.clipboard.writeText(text);
                return true;
            } catch (error) {
                console.warn('Clipboard API failed:', error);
            }
        }

        const helper = document.createElement('textarea');
        helper.value = text;
        helper.setAttribute('readonly', '');
        helper.style.position = 'fixed';
        helper.style.opacity = '0';
        helper.style.pointerEvents = 'none';
        document.body.appendChild(helper);
        helper.select();

        let success = false;
        try {
            success = document.execCommand('copy');
        } catch (error) {
            console.warn('execCommand copy failed:', error);
        }

        helper.remove();
        return success;
    },

    downloadCodeImage: async function(productId, card = null) {
        const product = AppStorage.getProductById(productId);
        const code = AppStorage.normalizeProductCode(product?.code || '');

        if (!product || !code) {
            this.showMessage('No code available to download for this product.', 'error');
            return;
        }

        let svg = card?.querySelector('.barcode-svg[data-code]');
        if (!svg) {
            svg = this.buildBarcodeSvgElement(code);
        }

        if (!svg) {
            this.showMessage('Could not generate barcode image for download.', 'error');
            return;
        }

        try {
            const pngBlob = await this.convertSvgToPngBlob(svg);
            if (!pngBlob) {
                this.showMessage('Could not generate PNG image.', 'error');
                return;
            }

            const safeName = this.slugifyFilePart(product.name || 'product');
            const safeCode = this.slugifyFilePart(code || 'code');
            const filename = `${safeName}-${safeCode}.png`;

            this.triggerBlobDownload(pngBlob, filename);
            this.showMessage(`Downloaded code image for ${product.name}.`, 'success');
        } catch (error) {
            console.error('Code image download failed:', error);
            this.showMessage('Failed to download code image.', 'error');
        }
    },

    buildBarcodeSvgElement: function(code) {
        if (!code || typeof JsBarcode === 'undefined') {
            return null;
        }

        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        try {
            JsBarcode(svg, code, {
                format: 'CODE128',
                width: 1.7,
                height: 52,
                displayValue: true,
                margin: 0,
                fontSize: 13,
                textMargin: 2
            });
            return svg;
        } catch (error) {
            console.warn('Failed to build barcode svg:', error);
            return null;
        }
    },

    convertSvgToPngBlob: function(svgElement) {
        return new Promise((resolve, reject) => {
            if (!svgElement) {
                resolve(null);
                return;
            }

            const clonedSvg = svgElement.cloneNode(true);
            if (!clonedSvg.getAttribute('xmlns')) {
                clonedSvg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
            }
            if (!clonedSvg.getAttribute('xmlns:xlink')) {
                clonedSvg.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
            }

            const box = svgElement.getBoundingClientRect();
            const exportWidth = Math.max(280, Math.round(box.width || 280));
            const exportHeight = Math.max(96, Math.round(box.height || 96));

            clonedSvg.setAttribute('width', String(exportWidth));
            clonedSvg.setAttribute('height', String(exportHeight));

            const serializer = new XMLSerializer();
            const svgString = serializer.serializeToString(clonedSvg);
            const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
            const svgUrl = URL.createObjectURL(svgBlob);
            const image = new Image();

            image.onload = () => {
                const scale = 3;
                const canvas = document.createElement('canvas');
                canvas.width = exportWidth * scale;
                canvas.height = exportHeight * scale;
                const context = canvas.getContext('2d');

                if (!context) {
                    URL.revokeObjectURL(svgUrl);
                    reject(new Error('Canvas context unavailable'));
                    return;
                }

                context.scale(scale, scale);
                context.fillStyle = '#ffffff';
                context.fillRect(0, 0, exportWidth, exportHeight);
                context.drawImage(image, 0, 0, exportWidth, exportHeight);
                URL.revokeObjectURL(svgUrl);

                canvas.toBlob((blob) => resolve(blob), 'image/png');
            };

            image.onerror = () => {
                URL.revokeObjectURL(svgUrl);
                reject(new Error('Failed to load SVG into image'));
            };

            image.src = svgUrl;
        });
    },

    triggerBlobDownload: function(blob, filename) {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    },

    slugifyFilePart: function(value) {
        const text = (value || '')
            .toString()
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '');

        return text || 'item';
    },

    printSingleCode: function(productId) {
        const product = AppStorage.getProductById(productId);
        if (!product || !AppStorage.normalizeProductCode(product.code)) {
            this.showMessage('This product has no code to print.', 'error');
            return;
        }

        this.openPrintWindow([product]);
    },

    printAllCodes: function() {
        const productsWithCodes = this.getProducts().filter(product =>
            AppStorage.normalizeProductCode(product.code)
        );

        if (productsWithCodes.length === 0) {
            this.showMessage('No product codes to print yet.', 'error');
            return;
        }

        this.openPrintWindow(productsWithCodes);
    },

    exportCodesCSV: function() {
        const products = this.getProducts();

        if (products.length === 0) {
            this.showMessage('No products available to export.', 'error');
            return;
        }

        let csv = 'Name,Category,Code,Price,Stock,LowStockThreshold\n';

        products.forEach(product => {
            const row = [
                this.escapeCsvCell(product.name || ''),
                this.escapeCsvCell(product.category || 'General'),
                this.escapeCsvCell(AppStorage.normalizeProductCode(product.code || '')),
                parseFloat(product.price || 0).toFixed(2),
                product.stock === null ? 'untracked' : product.stock,
                product.lowStockThreshold ?? 5
            ];

            csv += `${row.join(',')}\n`;
        });

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.href = url;
        link.download = `product-codes-${AppStorage.getLocalDateString()}.csv`;
        link.click();
        URL.revokeObjectURL(url);

        this.showMessage('Product code CSV exported.', 'success');
    },

    openPrintWindow: function(products) {
        const currency = AppStorage.getCurrency();
        const cards = products.map(product => {
            const code = AppStorage.normalizeProductCode(product.code || '');
            return `
                <article class="label-card">
                    <h3>${this.escapeHtml(product.name)}</h3>
                    <p class="meta">${this.escapeHtml(product.category || 'General')} | ${currency}${parseFloat(product.price || 0).toFixed(2)}</p>
                    <div class="barcode">${this.createBarcodeMarkup(code)}</div>
                    <p class="code">${this.escapeHtml(code)}</p>
                </article>
            `;
        }).join('');

        const printWindow = window.open('', '_blank', 'width=1100,height=800');
        if (!printWindow) {
            this.showMessage('Allow pop-ups to print product codes.', 'error');
            return;
        }

        printWindow.document.write(`
            <!DOCTYPE html>
            <html lang="en">
            <head>
                <meta charset="UTF-8">
                <title>Product Codes</title>
                <style>
                    * { box-sizing: border-box; }
                    body { margin: 0; font-family: Arial, sans-serif; padding: 16px; color: #111827; }
                    h1 { margin: 0 0 10px; font-size: 20px; }
                    p.note { margin: 0 0 16px; color: #6b7280; font-size: 13px; }
                    .sheet { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
                    .label-card { border: 1px solid #d1d5db; border-radius: 8px; padding: 10px; break-inside: avoid; }
                    .label-card h3 { margin: 0 0 4px; font-size: 14px; }
                    .label-card .meta { margin: 0 0 8px; font-size: 11px; color: #4b5563; }
                    .label-card .barcode { min-height: 60px; display: flex; align-items: center; justify-content: center; }
                    .label-card .barcode svg { width: 100%; max-width: 240px; height: 58px; }
                    .label-card .code { margin: 8px 0 0; font-size: 12px; font-weight: 700; text-align: center; letter-spacing: 0.5px; }
                    @media print {
                        body { padding: 8px; }
                        .sheet { gap: 8px; }
                    }
                </style>
            </head>
            <body>
                <h1>SmartSales Product Codes</h1>
                <p class="note">Use these labels in Sales scanner and click Mark Sold after recognition.</p>
                <section class="sheet">${cards}</section>
            </body>
            </html>
        `);
        printWindow.document.close();
        printWindow.focus();

        setTimeout(() => {
            printWindow.print();
        }, 300);
    },

    createBarcodeMarkup: function(code) {
        if (!code) {
            return `<span>${this.escapeHtml(code)}</span>`;
        }

        if (typeof JsBarcode === 'undefined') {
            return `<span>${this.escapeHtml(code)}</span>`;
        }

        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        try {
            JsBarcode(svg, code, {
                format: 'CODE128',
                width: 1.55,
                height: 52,
                displayValue: true,
                margin: 0,
                fontSize: 12,
                textMargin: 2
            });
            return svg.outerHTML;
        } catch (error) {
            console.warn('Barcode print rendering failed:', error);
            return `<span>${this.escapeHtml(code)}</span>`;
        }
    },

    showMessage: function(message, type = 'info', duration = 2800) {
        const messageEl = document.getElementById('pageMessage');
        if (!messageEl) return;

        messageEl.textContent = message;
        messageEl.classList.remove('muted', 'success', 'error');

        if (type === 'success') {
            messageEl.classList.add('success');
        } else if (type === 'error') {
            messageEl.classList.add('error');
        } else {
            messageEl.classList.add('muted');
        }

        clearTimeout(this.messageTimer);
        this.messageTimer = setTimeout(() => {
            messageEl.textContent = '';
            messageEl.classList.remove('success', 'error');
            messageEl.classList.add('muted');
        }, duration);
    },

    escapeHtml: function(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    },

    escapeAttr: function(text) {
        return this.escapeHtml(text)
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    },

    escapeCsvCell: function(value) {
        const text = String(value ?? '');
        return `"${text.replace(/"/g, '""')}"`;
    }
};

window.CodePage = CodePage;

document.addEventListener('DOMContentLoaded', () => {
    CodePage.init();
});
