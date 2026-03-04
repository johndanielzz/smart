/**
 * SmartSales Pro - Reports Module
 * Handles reports, charts, and export functionality
 */

const ReportsModule = {
    // Chart instances
    charts: {
        daily: null,
        weekly: null,
        pie: null
    },
    dailyRangeDays: 30,
    
    /**
     * Initialize reports module
     */
    init: function() {
        this.setupEventListeners();
        this.initCharts();
    },

    /**
     * Setup reports event listeners
     */
    setupEventListeners: function() {
        const rangeSelect = document.getElementById('dailyChartRange');
        if (!rangeSelect) return;

        rangeSelect.value = String(this.dailyRangeDays);
        rangeSelect.addEventListener('change', () => {
            const days = parseInt(rangeSelect.value, 10);
            this.dailyRangeDays = Number.isNaN(days) ? 30 : days;
            this.renderDailySalesChart();
        });
    },
    
    /**
     * Initialize all charts
     */
    initCharts: function() {
        this.renderDailySalesChart();
        this.renderWeeklyRevenueChart();
        this.renderProductPieChart();
    },
    
    /**
     * Render daily sales chart
     */
    renderDailySalesChart: function() {
        const canvas = document.getElementById('dailySalesChart');
        if (!canvas) return;
        
        const data = AppStorage.getDailySalesData(this.dailyRangeDays);
        
        // Destroy existing chart
        if (this.charts.daily) {
            this.charts.daily.destroy();
        }
        
        const isDark = document.body.dataset.theme === 'dark';
        const textColor = isDark ? '#94a3b8' : '#64748b';
        const gridColor = isDark ? '#334155' : '#e2e8f0';
        
        this.charts.daily = new Chart(canvas, {
            type: 'line',
            data: {
                labels: data.labels,
                datasets: [{
                    label: 'Revenue',
                    data: data.data,
                    borderColor: '#4f46e5',
                    backgroundColor: 'rgba(79, 70, 229, 0.1)',
                    fill: true,
                    tension: 0.4,
                    pointBackgroundColor: '#4f46e5',
                    pointBorderColor: '#fff',
                    pointBorderWidth: 2,
                    pointRadius: 4,
                    pointHoverRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        mode: 'index',
                        intersect: false,
                        backgroundColor: isDark ? '#1e293b' : '#fff',
                        titleColor: isDark ? '#f1f5f9' : '#1e293b',
                        bodyColor: isDark ? '#94a3b8' : '#64748b',
                        borderColor: isDark ? '#334155' : '#e2e8f0',
                        borderWidth: 1,
                        padding: 12,
                        displayColors: false,
                        callbacks: {
                            label: function(context) {
                                return AppStorage.formatCurrency(context.parsed.y);
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        grid: {
                            display: false
                        },
                        ticks: {
                            color: textColor,
                            maxRotation: 0,
                            autoSkip: true,
                            maxTicksLimit: 10
                        }
                    },
                    y: {
                        grid: {
                            color: gridColor
                        },
                        ticks: {
                            color: textColor,
                            callback: function(value) {
                                return AppStorage.formatCurrency(value);
                            }
                        }
                    }
                },
                interaction: {
                    mode: 'nearest',
                    axis: 'x',
                    intersect: false
                }
            }
        });
    },
    
    /**
     * Render weekly revenue chart
     */
    renderWeeklyRevenueChart: function() {
        const canvas = document.getElementById('weeklyRevenueChart');
        if (!canvas) return;
        
        const data = AppStorage.getWeeklyRevenueData();
        
        // Destroy existing chart
        if (this.charts.weekly) {
            this.charts.weekly.destroy();
        }
        
        const isDark = document.body.dataset.theme === 'dark';
        const textColor = isDark ? '#94a3b8' : '#64748b';
        const gridColor = isDark ? '#334155' : '#e2e8f0';
        
        this.charts.weekly = new Chart(canvas, {
            type: 'bar',
            data: {
                labels: data.labels,
                datasets: [{
                    label: 'Revenue',
                    data: data.data,
                    backgroundColor: [
                        '#4f46e5',
                        '#10b981',
                        '#f59e0b',
                        '#ef4444',
                        '#8b5cf6',
                        '#ec4899',
                        '#3b82f6'
                    ],
                    borderRadius: 8,
                    borderSkipped: false
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        backgroundColor: isDark ? '#1e293b' : '#fff',
                        titleColor: isDark ? '#f1f5f9' : '#1e293b',
                        bodyColor: isDark ? '#94a3b8' : '#64748b',
                        borderColor: isDark ? '#334155' : '#e2e8f0',
                        borderWidth: 1,
                        padding: 12,
                        displayColors: false,
                        callbacks: {
                            label: function(context) {
                                return AppStorage.formatCurrency(context.parsed.y);
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        grid: {
                            display: false
                        },
                        ticks: {
                            color: textColor
                        }
                    },
                    y: {
                        grid: {
                            color: gridColor
                        },
                        ticks: {
                            color: textColor,
                            callback: function(value) {
                                return AppStorage.formatCurrency(value);
                            }
                        }
                    }
                }
            }
        });
    },
    
    /**
     * Render product pie chart
     */
    renderProductPieChart: function() {
        const canvas = document.getElementById('productPieChart');
        if (!canvas) return;
        
        const data = AppStorage.getProductDistribution();
        
        // Destroy existing chart
        if (this.charts.pie) {
            this.charts.pie.destroy();
        }
        
        const isDark = document.body.dataset.theme === 'dark';
        
        this.charts.pie = new Chart(canvas, {
            type: 'doughnut',
            data: {
                labels: data.labels,
                datasets: [{
                    data: data.data,
                    backgroundColor: data.colors,
                    borderColor: isDark ? '#1e293b' : '#ffffff',
                    borderWidth: 3,
                    hoverOffset: 10
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '60%',
                plugins: {
                    legend: {
                        position: 'right',
                        labels: {
                            color: isDark ? '#f1f5f9' : '#1e293b',
                            padding: 15,
                            usePointStyle: true,
                            pointStyle: 'circle'
                        }
                    },
                    tooltip: {
                        backgroundColor: isDark ? '#1e293b' : '#fff',
                        titleColor: isDark ? '#f1f5f9' : '#1e293b',
                        bodyColor: isDark ? '#94a3b8' : '#64748b',
                        borderColor: isDark ? '#334155' : '#e2e8f0',
                        borderWidth: 1,
                        padding: 12,
                        callbacks: {
                            label: function(context) {
                                return `${context.label}: ${context.parsed}`;
                            }
                        }
                    }
                }
            }
        });
    },
    
    /**
     * Generate report
     */
    generateReport: function(type) {
        let title, sales, startDate, endDate;
        const today = new Date();
        const todayStr = AppStorage.getLocalDateString(today);
        
        switch (type) {
            case 'daily':
                startDate = endDate = todayStr;
                title = 'Daily Sales Report';
                break;
            case 'weekly':
                startDate = AppStorage.getLocalDateString(AppStorage.getWeekStartDate(today));
                endDate = todayStr;
                title = 'Weekly Sales Report';
                break;
            case 'monthly':
                startDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`;
                endDate = todayStr;
                title = 'Monthly Sales Report';
                break;
            case 'custom':
                startDate = document.getElementById('filterStartDate')?.value || '';
                endDate = document.getElementById('filterEndDate')?.value || '';
                if (!startDate || !endDate) {
                    App.showToast('Select start and end dates first', 'warning');
                    return;
                }
                title = 'Custom Sales Report';
                break;
            default:
                return;
        }
        
        sales = AppStorage.getSalesByDateRange(startDate, endDate);
        
        const currency = AppStorage.getCurrency();
        const totalRevenue = sales.reduce((sum, s) => sum + (s.total || 0), 0);
        const totalItems = sales.reduce((sum, s) => sum + (s.quantity || 0), 0);
        
        const content = `
            <div class="report-summary" style="margin-bottom: 20px; padding: 15px; background: var(--bg-tertiary); border-radius: 8px;">
                <h4 style="margin-bottom: 10px;">${title}</h4>
                <p style="color: var(--text-secondary); font-size: 14px;">${AppStorage.formatDate(startDate)} - ${AppStorage.formatDate(endDate)}</p>
                <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 15px; margin-top: 15px;">
                    <div>
                        <strong>Total Revenue</strong>
                        <p style="font-size: 18px; color: var(--primary-color);">${currency}${totalRevenue.toFixed(2)}</p>
                    </div>
                    <div>
                        <strong>Items Sold</strong>
                        <p style="font-size: 18px;">${totalItems}</p>
                    </div>
                    <div>
                        <strong>Transactions</strong>
                        <p style="font-size: 18px;">${sales.length}</p>
                    </div>
                </div>
            </div>
            <table class="data-table" style="width: 100%; border-collapse: collapse;">
                <thead>
                    <tr>
                        <th style="padding: 10px; border-bottom: 2px solid var(--border-color); text-align: left;">Product</th>
                        <th style="padding: 10px; border-bottom: 2px solid var(--border-color); text-align: left;">Customer</th>
                        <th style="padding: 10px; border-bottom: 2px solid var(--border-color); text-align: right;">Qty</th>
                        <th style="padding: 10px; border-bottom: 2px solid var(--border-color); text-align: right;">Price</th>
                        <th style="padding: 10px; border-bottom: 2px solid var(--border-color); text-align: right;">Total</th>
                        <th style="padding: 10px; border-bottom: 2px solid var(--border-color); text-align: left;">Date</th>
                    </tr>
                </thead>
                <tbody>
                    ${sales.length > 0 ? sales.map(s => `
                        <tr>
                            <td style="padding: 10px; border-bottom: 1px solid var(--border-color);">${this.escapeHtml(s.productName)}</td>
                            <td style="padding: 10px; border-bottom: 1px solid var(--border-color);">${this.escapeHtml(s.customerName || 'Walk-in')}</td>
                            <td style="padding: 10px; border-bottom: 1px solid var(--border-color); text-align: right;">${s.quantity}</td>
                            <td style="padding: 10px; border-bottom: 1px solid var(--border-color); text-align: right;">${currency}${parseFloat(s.price || 0).toFixed(2)}</td>
                            <td style="padding: 10px; border-bottom: 1px solid var(--border-color); text-align: right; font-weight: 600;">${currency}${(s.total || 0).toFixed(2)}</td>
                            <td style="padding: 10px; border-bottom: 1px solid var(--border-color);">${AppStorage.formatDate(s.date)}</td>
                        </tr>
                    `).join('') : `
                        <tr>
                            <td colspan="6" style="padding: 20px; text-align: center; color: var(--text-muted);">No sales in this period</td>
                        </tr>
                    `}
                </tbody>
            </table>
        `;
        
        document.getElementById('reportModalTitle').textContent = title;
        document.getElementById('reportContent').innerHTML = content;
        document.getElementById('reportModal').classList.add('active');
    },
    
    /**
     * Print report
     */
    printReport: function() {
        const content = document.getElementById('reportContent').innerHTML;
        const printWindow = window.open('', '_blank');
        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Sales Report</title>
                <style>
                    body { font-family: Arial, sans-serif; padding: 20px; }
                    table { width: 100%; border-collapse: collapse; }
                    th, td { padding: 8px; border-bottom: 1px solid #ddd; text-align: left; }
                    th { background: #f5f5f5; }
                </style>
            </head>
            <body>${content}</body>
            </html>
        `);
        printWindow.document.close();
        printWindow.print();
    },
    
    /**
     * Export to PDF
     */
    exportToPDF: function() {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();
        
        const sales = AppStorage.getSales();
        const currency = AppStorage.getCurrency();
        const settings = AppStorage.getSettings();
        const totalRevenue = sales.reduce((sum, s) => sum + (s.total || 0), 0);
        
        // Header
        doc.setFontSize(20);
        doc.setTextColor(79, 70, 229);
        doc.text(settings.businessName || 'SmartSales Pro', 14, 20);
        
        doc.setFontSize(12);
        doc.setTextColor(100, 116, 139);
        doc.text('Sales Report', 14, 30);
        doc.text(`Generated: ${new Date().toLocaleDateString()}`, 14, 36);
        
        // Summary
        doc.setFontSize(11);
        doc.setTextColor(30, 41, 59);
        doc.text(`Total Sales: ${sales.length}`, 14, 48);
        doc.text(`Total Revenue: ${currency}${totalRevenue.toFixed(2)}`, 14, 54);
        
        // Table
        const tableData = sales.map(s => [
            s.productName,
            s.customerName || 'Walk-in',
            s.quantity.toString(),
            `${currency}${parseFloat(s.price || 0).toFixed(2)}`,
            `${currency}${(s.total || 0).toFixed(2)}`,
            AppStorage.formatDate(s.date)
        ]);
        
        doc.autoTable({
            head: [['Product', 'Customer', 'Qty', 'Price', 'Total', 'Date']],
            body: tableData,
            startY: 64,
            theme: 'grid',
            headStyles: {
                fillColor: [79, 70, 229],
                textColor: 255,
                fontStyle: 'bold'
            },
            styles: {
                fontSize: 9,
                cellPadding: 3
            },
            alternateRowStyles: {
                fillColor: [248, 250, 252]
            }
        });
        
        // Footer
        const pageCount = doc.internal.getNumberOfPages();
        for (let i = 1; i <= pageCount; i++) {
            doc.setPage(i);
            doc.setFontSize(8);
            doc.setTextColor(148, 163, 184);
            doc.text(
                `Page ${i} of ${pageCount} | Generated by SmartSales Pro`,
                doc.internal.pageSize.getWidth() / 2,
                doc.internal.pageSize.getHeight() - 10,
                { align: 'center' }
            );
        }
        
        doc.save(`sales-report-${AppStorage.getLocalDateString()}.pdf`);
        App.showToast('PDF exported successfully', 'success');
    },
    
    /**
     * Export to Excel
     */
    exportToExcel: function() {
        const sales = AppStorage.getSales();
        const currency = AppStorage.getCurrency();
        
        // Prepare data
        const data = sales.map(s => ({
            'Product': s.productName,
            'Customer': s.customerName || 'Walk-in',
            'Price': parseFloat(s.price || 0),
            'Quantity': s.quantity,
            'Total': s.total,
            'Date': s.date,
            'Timestamp': s.timestamp
        }));
        
        // Create workbook
        const ws = XLSX.utils.json_to_sheet(data);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Sales');
        
        // Set column widths
        ws['!cols'] = [
            { wch: 30 }, // Product
            { wch: 20 }, // Customer
            { wch: 10 }, // Price
            { wch: 10 }, // Quantity
            { wch: 12 }, // Total
            { wch: 15 }, // Date
            { wch: 20 }  // Timestamp
        ];
        
        // Download
        XLSX.writeFile(wb, `sales-data-${AppStorage.getLocalDateString()}.xlsx`);
        App.showToast('Excel exported successfully', 'success');
    },
    
    /**
     * Export to CSV
     */
    exportToCSV: function() {
        const sales = AppStorage.getSales();
        
        // Header
        let csv = 'Product,Customer,Price,Quantity,Total,Date,Timestamp\n';
        
        // Data
        sales.forEach(s => {
            csv += `"${s.productName}","${s.customerName || 'Walk-in'}",${s.price},${s.quantity},${s.total},${s.date},${s.timestamp}\n`;
        });
        
        // Download
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `sales-data-${AppStorage.getLocalDateString()}.csv`;
        link.click();
        
        App.showToast('CSV exported successfully', 'success');
    },
    
    /**
     * Export to Image
     */
    exportToImage: function() {
        const reportContent = document.getElementById('reportContent');
        
        if (!reportContent || reportContent.innerHTML.trim() === '') {
            // If no report is open, generate a quick report
            this.generateReport('daily');
            setTimeout(() => {
                this.doExportImage();
            }, 500);
            return;
        }
        
        this.doExportImage();
    },
    
    /**
     * Do export to image
     */
    doExportImage: function() {
        const reportContent = document.getElementById('reportContent');
        
        html2canvas(reportContent, {
            scale: 2,
            backgroundColor: document.body.dataset.theme === 'dark' ? '#1e293b' : '#ffffff',
            logging: false
        }).then(canvas => {
            const link = document.createElement('a');
            link.download = `sales-report-${AppStorage.getLocalDateString()}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
            
            App.showToast('Image exported successfully', 'success');
        });
    },
    
    /**
     * Backup data
     */
    backupData: function() {
        const data = AppStorage.exportData();
        const blob = new Blob([data], { type: 'application/json' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `smartsales-backup-${AppStorage.getLocalDateString()}.json`;
        link.click();
        
        App.showToast('Backup created successfully', 'success');
    },
    
    /**
     * Restore data
     */
    restoreData: function(event) {
        const file = event.target.files[0];
        if (!file) return;
        
        const reader = new FileReader();
        reader.onload = (e) => {
            const result = AppStorage.importData(e.target.result);
            
            if (result.success) {
                App.showToast('Data restored successfully', 'success');
                
                // Reload page to refresh all data
                setTimeout(() => {
                    window.location.reload();
                }, 1000);
            } else {
                App.showToast('Failed to restore data: ' + result.error, 'error');
            }
        };
        reader.readAsText(file);
        
        // Reset input
        event.target.value = '';
    },
    
    /**
     * Clear all data
     */
    clearData: function() {
        AppStorage.clearAllData();
        App.showToast('All data cleared', 'success');
        
        // Reload page
        setTimeout(() => {
            window.location.reload();
        }, 1000);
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
     * Refresh charts (call after theme change)
     */
    refreshCharts: function() {
        this.initCharts();
    }
};

// Make ReportsModule available globally
window.ReportsModule = ReportsModule;

// Global export functions
window.generateReport = function(type) {
    ReportsModule.generateReport(type);
};

window.exportToPDF = function() {
    ReportsModule.exportToPDF();
};

window.exportToExcel = function() {
    ReportsModule.exportToExcel();
};

window.exportToCSV = function() {
    ReportsModule.exportToCSV();
};

window.exportToImage = function() {
    ReportsModule.exportToImage();
};

window.backupData = function() {
    ReportsModule.backupData();
};

window.restoreData = function(event) {
    ReportsModule.restoreData(event);
};

window.confirmClearData = function() {
    App.showConfirm(
        'Clear All Data',
        'Are you sure you want to delete ALL data? This action cannot be undone!',
        () => {
            ReportsModule.clearData();
        }
    );
};

window.printReport = function() {
    ReportsModule.printReport();
};
