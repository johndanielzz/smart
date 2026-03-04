/**
 * SmartSales Pro - Weekly Insights Page
 */

const WeeklyInsightsPage = {
    chart: null,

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
        const refreshBtn = document.getElementById('refreshBtn');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', () => this.render());
        }

        const themeBtn = document.getElementById('themeBtn');
        if (themeBtn) {
            themeBtn.addEventListener('click', () => this.toggleTheme());
        }

        const exportBtn = document.getElementById('exportWeekCsv');
        if (exportBtn) {
            exportBtn.addEventListener('click', () => this.exportWeekCSV());
        }
    },

    getWeekRangeLabel: function() {
        const today = new Date();
        const weekStart = AppStorage.getWeekStartDate(today);

        const start = weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        const end = today.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

        return `${start} - ${end}`;
    },

    getWeeklySales: function() {
        return AppStorage.getWeekSales().sort((a, b) => new Date(b.timestamp || b.date) - new Date(a.timestamp || a.date));
    },

    getDailyTotals: function(sales) {
        const labels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const totals = [0, 0, 0, 0, 0, 0, 0];

        const start = AppStorage.getWeekStartDate(new Date());
        const end = new Date();
        end.setHours(23, 59, 59, 999);

        sales.forEach(sale => {
            const date = new Date(`${sale.date}T00:00:00`);
            if (date >= start && date <= end) {
                totals[date.getDay()] += parseFloat(sale.total || 0);
            }
        });

        return { labels, totals };
    },

    getTopProducts: function(sales, limit = 6) {
        const map = {};

        sales.forEach(sale => {
            if (!map[sale.productName]) {
                map[sale.productName] = { name: sale.productName, qty: 0, amount: 0 };
            }

            map[sale.productName].qty += parseInt(sale.quantity, 10) || 0;
            map[sale.productName].amount += parseFloat(sale.total || 0);
        });

        return Object.values(map)
            .sort((a, b) => b.qty - a.qty)
            .slice(0, limit);
    },

    getTopCustomers: function(sales, limit = 6) {
        const map = {};

        sales.forEach(sale => {
            const name = (sale.customerName || 'Walk-in').toString().trim() || 'Walk-in';
            if (!map[name]) {
                map[name] = { name, count: 0, amount: 0 };
            }

            map[name].count += 1;
            map[name].amount += parseFloat(sale.total || 0);
        });

        return Object.values(map)
            .sort((a, b) => b.amount - a.amount)
            .slice(0, limit);
    },

    renderStats: function(sales) {
        const currency = AppStorage.getCurrency();
        const revenue = sales.reduce((sum, sale) => sum + (sale.total || 0), 0);
        const items = sales.reduce((sum, sale) => sum + (sale.quantity || 0), 0);
        const avg = sales.length > 0 ? revenue / sales.length : 0;

        document.getElementById('weekRange').textContent = this.getWeekRangeLabel();
        document.getElementById('statRevenue').textContent = `${currency}${revenue.toFixed(2)}`;
        document.getElementById('statTransactions').textContent = sales.length;
        document.getElementById('statItems').textContent = items;
        document.getElementById('statAverage').textContent = `${currency}${avg.toFixed(2)}`;
    },

    renderChart: function(sales) {
        const canvas = document.getElementById('weekChart');
        if (!canvas) return;

        const { labels, totals } = this.getDailyTotals(sales);

        if (this.chart) {
            this.chart.destroy();
        }

        const isDark = document.body.dataset.theme === 'dark';

        this.chart = new Chart(canvas, {
            type: 'bar',
            data: {
                labels,
                datasets: [{
                    label: 'Revenue',
                    data: totals,
                    borderRadius: 6,
                    backgroundColor: ['#4f46e5', '#6366f1', '#818cf8', '#22c55e', '#f59e0b', '#f97316', '#ef4444']
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: (context) => AppStorage.formatCurrency(context.parsed.y)
                        },
                        backgroundColor: isDark ? '#1e293b' : '#ffffff',
                        titleColor: isDark ? '#f1f5f9' : '#1e293b',
                        bodyColor: isDark ? '#94a3b8' : '#64748b'
                    }
                },
                scales: {
                    x: {
                        ticks: {
                            color: isDark ? '#94a3b8' : '#64748b'
                        },
                        grid: { display: false }
                    },
                    y: {
                        ticks: {
                            color: isDark ? '#94a3b8' : '#64748b',
                            callback: (value) => AppStorage.formatCurrency(value)
                        },
                        grid: {
                            color: isDark ? '#334155' : '#e2e8f0'
                        }
                    }
                }
            }
        });
    },

    renderTopLists: function(sales) {
        const currency = AppStorage.getCurrency();

        const topProducts = this.getTopProducts(sales);
        const topCustomers = this.getTopCustomers(sales);

        const productsList = document.getElementById('topProductsList');
        const customersList = document.getElementById('topCustomersList');

        if (topProducts.length === 0) {
            productsList.innerHTML = '<li class="empty">No weekly product data.</li>';
        } else {
            productsList.innerHTML = topProducts.map(item => `
                <li>
                    <span>${this.escapeHtml(item.name)}</span>
                    <span class="muted">${item.qty} sold | ${currency}${item.amount.toFixed(2)}</span>
                </li>
            `).join('');
        }

        if (topCustomers.length === 0) {
            customersList.innerHTML = '<li class="empty">No weekly customer data.</li>';
        } else {
            customersList.innerHTML = topCustomers.map(item => `
                <li>
                    <span>${this.escapeHtml(item.name)}</span>
                    <span class="muted">${item.count} orders | ${currency}${item.amount.toFixed(2)}</span>
                </li>
            `).join('');
        }
    },

    renderTable: function(sales) {
        const tbody = document.getElementById('weekSalesBody');
        const currency = AppStorage.getCurrency();

        if (sales.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="empty">No sales recorded this week.</td></tr>';
            return;
        }

        tbody.innerHTML = sales.map((sale, index) => `
            <tr>
                <td>${index + 1}</td>
                <td>${AppStorage.formatDate(sale.date)}</td>
                <td>${this.escapeHtml(sale.productName)}</td>
                <td>${this.escapeHtml(sale.customerName || 'Walk-in')}</td>
                <td>${sale.quantity}</td>
                <td>${currency}${parseFloat(sale.total || 0).toFixed(2)}</td>
            </tr>
        `).join('');
    },

    exportWeekCSV: function() {
        const sales = this.getWeeklySales();
        let csv = 'Date,Product,Customer,Quantity,Price,Total\n';

        sales.forEach(sale => {
            csv += `${sale.date},"${sale.productName}","${sale.customerName || 'Walk-in'}",${sale.quantity},${sale.price},${sale.total}\n`;
        });

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `weekly-insights-${AppStorage.getLocalDateString()}.csv`;
        link.click();
    },

    escapeHtml: function(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    },

    render: function() {
        const weeklySales = this.getWeeklySales();
        this.renderStats(weeklySales);
        this.renderChart(weeklySales);
        this.renderTopLists(weeklySales);
        this.renderTable(weeklySales);
    }
};

window.WeeklyInsightsPage = WeeklyInsightsPage;

document.addEventListener('DOMContentLoaded', () => {
    WeeklyInsightsPage.init();
});
