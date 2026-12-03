/**
 * MarginPH — UI Controller, Chart.js Visualizations & Freemium Flow
 */

(function () {
    'use strict';

    const M = window.MarginPH;
    const state = {
        activeTab: 'calculator',
        platform: 'shopee',
        parsedFile: null,
        customMapping: null,
        analytics: null,
        orderFilter: 'all',
        charts: {
            unit: null,
            donut: null,
            skuBar: null
        }
    };

    const $ = (id) => document.getElementById(id);

    /* ============================================================
       INITIALIZATION
    ============================================================ */
    document.addEventListener('DOMContentLoaded', function () {
        captureReferralCode();
        initTheme();
        initNavigation();
        initCalculator();
        initAnalyzer();
        initBirTaxHelper();
        initProModal();
        initShockCardModal();

        // Check URL hash (#calculator, #analyzer, #tax)
        const hashTab = (location.hash || '').replace('#', '');
        if (['calculator', 'analyzer', 'tax'].includes(hashTab)) {
            switchTab(hashTab);
        }
    });

    function captureReferralCode() {
        try {
            const params = new URLSearchParams(location.search);
            const ref = (params.get('ref') || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
            if (ref && ref.length >= 2 && ref.length <= 24) {
                localStorage.setItem('marginph_ref_code', ref);
            }
        } catch (e) {}
    }

    function getReferralCode() {
        try {
            return localStorage.getItem('marginph_ref_code') || '';
        } catch (e) {
            return '';
        }
    }

    /* ============================================================
       THEME (LIGHT / DARK)
    ============================================================ */
    function initTheme() {
        const saved = localStorage.getItem('marginph_theme') || 'light';
        applyTheme(saved);
        $('themeToggleBtn').addEventListener('click', function () {
            const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
            applyTheme(next);
            localStorage.setItem('marginph_theme', next);
        });
    }

    function applyTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        $('themeToggleBtn').textContent = theme === 'dark' ? '☀️' : '🌙';
    }

    /* ============================================================
       NAVIGATION
    ============================================================ */
    function initNavigation() {
        document.querySelectorAll('[data-tab]').forEach(btn => {
            btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab')));
        });
        document.querySelectorAll('[data-goto]').forEach(btn => {
            btn.addEventListener('click', () => switchTab(btn.getAttribute('data-goto')));
        });
    }

    function switchTab(tabName) {
        state.activeTab = tabName;
        location.hash = tabName;

        document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('is-active'));
        const panel = $('tab-' + tabName);
        if (panel) panel.classList.add('is-active');

        document.querySelectorAll('[data-tab]').forEach(btn => {
            const active = btn.getAttribute('data-tab') === tabName;
            btn.classList.toggle('is-active', active);
            if (btn.hasAttribute('aria-selected')) btn.setAttribute('aria-selected', String(active));
        });

        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    /* ============================================================
       TAB 1: 2026 FEE & PRICING CALCULATOR
    ============================================================ */
    function initCalculator() {
        populateCategories('shopee');

        document.querySelectorAll('[data-platform]').forEach(btn => {
            btn.addEventListener('click', function () {
                const plat = btn.getAttribute('data-platform');
                state.platform = plat;
                document.querySelectorAll('[data-platform]').forEach(b => b.classList.toggle('is-active', b === btn));
                populateCategories(plat);
                applyPlatformDefaults(plat);
                runUnitCalculation();
            });
        });

        $('calcSellerType').addEventListener('change', () => {
            applyCategoryRate();
            runUnitCalculation();
        });

        $('calcCategory').addEventListener('change', () => {
            applyCategoryRate();
            runUnitCalculation();
        });

        const reactiveIds = [
            'calcSellingPrice', 'calcCogs', 'calcPackaging', 'calcSellerVoucher',
            'calcBuyerShipping', 'calcCommRate', 'calcTxRate', 'calcShipProgRate',
            'calcOpfFlat', 'calcGrowthRate', 'calcAcosRate', 'calcRtsRate',
            'chkMdv', 'chkLiveXtra', 'chkSpayLater', 'chkBirCwt', 'targetMarginRange'
        ];
        reactiveIds.forEach(id => {
            const el = $(id);
            if (el) {
                el.addEventListener('input', runUnitCalculation);
                el.addEventListener('change', runUnitCalculation);
            }
        });

        $('resetCalcBtn').addEventListener('click', () => {
            $('calcSellingPrice').value = 499;
            $('calcCogs').value = 165;
            $('calcPackaging').value = 12;
            $('calcSellerVoucher').value = 0;
            $('calcBuyerShipping').value = 45;
            $('calcAcosRate').value = 8;
            $('calcRtsRate').value = 2;
            $('targetMarginRange').value = 30;
            applyPlatformDefaults(state.platform);
            runUnitCalculation();
        });

        $('applyRecPriceBtn').addEventListener('click', function () {
            const rec = Number(this.getAttribute('data-rec-price') || 0);
            if (rec > 0) {
                $('calcSellingPrice').value = rec;
                runUnitCalculation();
            }
        });

        applyPlatformDefaults('shopee');
        runUnitCalculation();
    }

    function populateCategories(platform) {
        const preset = M.PLATFORM_PRESETS[platform];
        const sel = $('calcCategory');
        sel.innerHTML = preset.categories
            .map(c => `<option value="${c.id}">${c.label}</option>`)
            .join('');
        sel.value = 'beauty';

        // Toggle Shopee-only chips
        $('wrapLiveXtra').classList.toggle('is-hidden', platform === 'tiktok');
        $('wrapSpayLater').classList.toggle('is-hidden', platform === 'tiktok');
        if (platform === 'tiktok') {
            $('chkLiveXtra').checked = false;
            $('chkSpayLater').checked = false;
        }
    }

    function applyPlatformDefaults(platform) {
        const preset = M.PLATFORM_PRESETS[platform];
        const sType = $('calcSellerType').value;
        const st = preset.sellerTypes[sType] || preset.sellerTypes.marketplace;

        $('calcTxRate').value = preset.transactionFeeRate;
        $('calcShipProgRate').value = st.defaultShippingProg;
        $('calcOpfFlat').value = st.defaultOpf;
        $('calcGrowthRate').value = st.defaultGrowth;
        applyCategoryRate();
    }

    function applyCategoryRate() {
        const preset = M.PLATFORM_PRESETS[state.platform];
        const catId = $('calcCategory').value;
        const sType = $('calcSellerType').value;
        const found = preset.categories.find(c => c.id === catId);
        if (found && catId !== 'custom') {
            $('calcCommRate').value = sType === 'mall' ? found.mall : found.mp;
        }
    }

    function readCalcInputs() {
        const preset = M.PLATFORM_PRESETS[state.platform];
        return {
            platform: state.platform,
            sellingPrice: Number($('calcSellingPrice').value) || 0,
            sellerVoucher: Number($('calcSellerVoucher').value) || 0,
            buyerShipping: Number($('calcBuyerShipping').value) || 0,
            cogs: Number($('calcCogs').value) || 0,
            packaging: Number($('calcPackaging').value) || 0,
            commissionRate: Number($('calcCommRate').value) || 0,
            txRate: Number($('calcTxRate').value) || 0,
            shippingProgRate: Number($('calcShipProgRate').value) || 0,
            opfFlat: Number($('calcOpfFlat').value) || 0,
            growthRate: Number($('calcGrowthRate').value) || 0,
            enableMdv: $('chkMdv').checked,
            mdvRate: preset.mdvRate,
            enableLiveXtra: $('chkLiveXtra').checked,
            liveXtraRate: preset.liveXtraRate,
            enableSpayLater: $('chkSpayLater').checked,
            spayLaterRate: preset.spayLaterRate,
            enableBirCwt: $('chkBirCwt').checked,
            acosRate: Number($('calcAcosRate').value) || 0,
            rtsRate: Number($('calcRtsRate').value) || 0
        };
    }

    function runUnitCalculation() {
        const params = readCalcInputs();
        const res = M.calculateUnitProfit(params);

        const hero = $('profitHeroBox');
        hero.classList.toggle('is-loss', res.cashProfitAfterCwt < 0);

        $('outNetProfit').textContent = M.formatPHP(res.cashProfitAfterCwt, true);
        $('outMarginPill').textContent = 'Margin: ' + res.netMarginPct.toFixed(1) + '%';
        $('outRoiPill').textContent = 'ROI: ' + Math.round(res.roiPct) + '%';
        $('outFeePctPill').textContent = 'Fees: ' + res.totalFeePct.toFixed(1) + '%';

        $('outNetPrice').textContent = M.formatPHP(res.netPrice);
        $('outCommFee').textContent = '-' + M.formatPHP(res.commissionFee);
        $('outTxFee').textContent = '-' + M.formatPHP(res.transactionFee);
        $('outShipOpfFee').textContent = '-' + M.formatPHP(res.shippingProgFee + res.orderProcessingFee + res.growthFee);
        $('outProgFee').textContent = '-' + M.formatPHP(res.mdvFee + res.liveXtraFee + res.spayLaterFee);
        $('outBirFee').textContent = '-' + M.formatPHP(res.birWithholdingTax);
        $('outBankPayout').textContent = M.formatPHP(res.netBankPayout);
        $('outCogsPack').textContent = '-' + M.formatPHP(res.cogs + res.packaging);
        $('outAdsRts').textContent = '-' + M.formatPHP(res.adSpend + res.rtsBuffer);
        $('outBreakEvenRoas').textContent = Number.isFinite(res.breakEvenRoas) && res.breakEvenRoas > 0
            ? res.breakEvenRoas.toFixed(2) + 'x'
            : 'N/A (Loss)';

        // Reverse Pricing Solver
        const target = Number($('targetMarginRange').value) || 30;
        $('targetMarginDisplay').textContent = target + '%';
        const solved = M.solveRecommendedPrice(params, target);
        const applyBtn = $('applyRecPriceBtn');
        if (solved.feasible) {
            $('reverseResultText').innerHTML =
                `Recommended Price: <strong>${M.formatPHP(solved.price)}</strong> <small>(nets ${M.formatPHP(solved.result.cashProfitAfterCwt)}/order)</small>`;
            applyBtn.setAttribute('data-rec-price', String(solved.price));
            applyBtn.disabled = false;
        } else {
            $('reverseResultText').textContent = solved.reason;
            applyBtn.setAttribute('data-rec-price', '0');
            applyBtn.disabled = true;
        }

        renderUnitChart(res);
    }

    function renderUnitChart(res) {
        if (typeof Chart === 'undefined') return;
        const ctx = $('unitBreakdownChart');
        if (!ctx) return;

        const dataValues = [
            Math.max(0, res.cashProfitAfterCwt),
            res.cogs + res.packaging,
            res.totalPlatformFees,
            res.adSpend + res.rtsBuffer,
            res.birWithholdingTax
        ];

        if (state.charts.unit) {
            state.charts.unit.data.datasets[0].data = dataValues;
            state.charts.unit.update('none');
            return;
        }

        state.charts.unit = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['True Net Profit', 'COGS & Pack', 'Platform Fees', 'Ads & RTS', 'BIR 0.5% Credit'],
                datasets: [{
                    data: dataValues,
                    backgroundColor: ['#059669', '#64748b', '#ef4444', '#f59e0b', '#0284c7'],
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '62%',
                plugins: {
                    legend: {
                        position: 'right',
                        labels: { boxWidth: 10, font: { size: 11, weight: '600' } }
                    }
                }
            }
        });
    }

    /* ============================================================
       TAB 2: 100% LOCAL EXCEL / CSV ANALYZER
    ============================================================ */
    function initAnalyzer() {
        const dropzone = $('dropzone');
        const fileInput = $('excelFileInput');

        $('browseFileBtn').addEventListener('click', () => fileInput.click());
        $('loadSampleBtn').addEventListener('click', loadDemoDataset);
        $('dropSampleBtn').addEventListener('click', loadDemoDataset);

        fileInput.addEventListener('change', (e) => {
            if (e.target.files && e.target.files[0]) {
                handleUploadedFile(e.target.files[0]);
            }
        });

        ['dragenter', 'dragover'].forEach(ev => {
            dropzone.addEventListener(ev, (e) => {
                e.preventDefault();
                dropzone.classList.add('is-dragover');
            });
        });

        ['dragleave', 'drop'].forEach(ev => {
            dropzone.addEventListener(ev, (e) => {
                e.preventDefault();
                dropzone.classList.remove('is-dragover');
            });
        });

        dropzone.addEventListener('drop', (e) => {
            const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
            if (file) handleUploadedFile(file);
        });

        $('toggleMapperBtn').addEventListener('click', () => {
            $('columnMapperPanel').classList.toggle('is-hidden');
        });

        $('applyMappingBtn').addEventListener('click', applyCustomColumnMapping);

        $('exportCogsBtn').addEventListener('click', exportCogsJson);
        $('exportAuditCsvBtn').addEventListener('click', exportAuditCsv);
        $('gateUnlockBtn').addEventListener('click', openProModal);

        $('syncToBirBtn').addEventListener('click', () => {
            if (!state.analytics) return;
            const s = state.analytics.summary;
            $('birPeriodMode').value = 'quarterly';
            $('birGrossSales').value = Math.round(s.grossSales);
            $('birExpenses').value = Math.round(s.totalCogs + s.totalPlatformFees);
            $('birForm2307').value = Math.round(s.totalBirWithholding);
            $('birSyncBadge').classList.remove('is-hidden');
            runBirComparison();
            switchTab('tax');
        });

        document.querySelectorAll('[data-order-filter]').forEach(btn => {
            btn.addEventListener('click', () => {
                state.orderFilter = btn.getAttribute('data-order-filter');
                document.querySelectorAll('[data-order-filter]').forEach(b => b.classList.toggle('is-active', b === btn));
                renderOrdersTable();
            });
        });
    }

    function handleUploadedFile(file) {
        const reader = new FileReader();
        reader.onload = function (ev) {
            try {
                state.parsedFile = M.parseWorkbookArrayBuffer(ev.target.result, file.name);
                state.customMapping = null;
                refreshAnalyticsUI();
            } catch (err) {
                alert('Could not parse file: ' + err.message);
            }
        };
        reader.readAsArrayBuffer(file);
    }

    function loadDemoDataset() {
        state.parsedFile = M.createSampleShopeeDataset();
        state.customMapping = null;
        refreshAnalyticsUI();
    }

    function refreshAnalyticsUI() {
        if (!state.parsedFile) return;
        state.analytics = M.buildAnalytics(state.parsedFile, state.customMapping);
        const a = state.analytics;
        const s = a.summary;
        const isPro = M.isProUnlocked();

        $('analyzerResults').classList.remove('is-hidden');
        $('syncToBirBtn').disabled = false;

        // File bar
        const pBadge = $('detectedPlatformBadge');
        pBadge.textContent = a.platform === 'tiktok' ? 'TIKTOK SHOP PH' : (a.platform === 'shopee' ? 'SHOPEE PH' : 'CUSTOM CSV');
        pBadge.classList.toggle('is-tiktok', a.platform === 'tiktok');
        $('loadedFileName').textContent = a.fileName;
        $('loadedFileMeta').textContent = `${s.orderCount} orders • ${a.skuList.length} unique SKUs`;

        // Shock Banner
        const shock = $('shockBanner');
        const hasLoss = s.lossOrderCount > 0;
        shock.classList.toggle('is-healthy', !hasLoss);
        if (hasLoss) {
            $('shockBannerText').innerHTML =
                `<strong>Payout Illusion Alert:</strong> Platform fees &amp; deductions took <strong>${M.formatPHP(s.totalPlatformFees)} (${s.effectiveFeeRate.toFixed(1)}%)</strong> of your gross sales — and <strong>${s.lossOrderCount} out of ${s.orderCount} orders LOST money</strong> (including ${s.returnedCount} RTS/returns). Review the red rows below!`;
        } else {
            $('shockBannerText').innerHTML =
                `<strong>Healthy Margin Check:</strong> All ${s.orderCount} orders were profitable, with ${s.effectiveFeeRate.toFixed(1)}% effective platform fee rate. Make sure all SKU COGS are entered below for 100% accuracy.`;
        }

        // KPIs
        $('kpiGrossSales').textContent = M.formatPHP(s.grossSales);
        $('kpiOrderCount').textContent = `${s.orderCount} orders (${s.returnedCount} RTS/Returns)`;
        $('kpiTotalFees').textContent = M.formatPHP(s.totalPlatformFees);
        $('kpiFeeRate').textContent = `${s.effectiveFeeRate.toFixed(1)}% effective deduction rate`;
        $('kpiNetPayout').textContent = M.formatPHP(s.totalNetPayout);
        $('kpiBirWithheld').textContent = `BIR 0.5% Credit: ${M.formatPHP(s.totalBirWithholding)}${s.birAnyEstimated ? ' (est.)' : ''}`;

        $('kpiTrueProfit').textContent = M.formatPHP(s.totalTrueProfit, true);
        $('kpiNetMargin').textContent = `${s.netMarginPct.toFixed(1)}% Net Margin (${Math.round(s.cogsCoveragePct)}% COGS set)`;
        const pCard = $('kpiProfitCard');
        pCard.classList.toggle('kpi-loss', s.totalTrueProfit < 0);
        pCard.classList.toggle('kpi-profit', s.totalTrueProfit >= 0);

        const limitBadge = $('skuLimitBadge');
        limitBadge.textContent = isPro ? '👑 Pro: Unlimited SKUs Unlocked' : 'Free: First 5 SKUs editable';
        limitBadge.classList.toggle('is-pro', isPro);

        renderMapperUI();
        renderSettlementCharts();
        renderSkuTable();
        renderOrdersTable();
    }

    function renderMapperUI() {
        const a = state.analytics;
        const fields = [
            { key: 'orderId', label: 'Order ID' },
            { key: 'sku', label: 'SKU / Product Name' },
            { key: 'grossPrice', label: 'Gross Product Price' },
            { key: 'commissionFee', label: 'Commission Fee' },
            { key: 'transactionFee', label: 'Transaction Fee' },
            { key: 'serviceFee', label: 'Service / Ship / OPF Fee' },
            { key: 'birWithholding', label: 'BIR 0.5% Withholding' },
            { key: 'netPayout', label: 'Net Released Payout' }
        ];

        const grid = $('mapperGrid');
        grid.innerHTML = fields.map(f => {
            const currentIdx = (a.columnMap[f.key] && a.columnMap[f.key].length) ? a.columnMap[f.key][0] : -1;
            const opts = ['<option value="-1">-- Not Mapped --</option>']
                .concat(a.headers.map((h, idx) => `<option value="${idx}" ${idx === currentIdx ? 'selected' : ''}>${escapeHtml(h || 'Column ' + (idx + 1))}</option>`))
                .join('');
            return `<div class="field"><label>${f.label}</label><select class="input" data-map-field="${f.key}">${opts}</select></div>`;
        }).join('');
    }

    function applyCustomColumnMapping() {
        if (!state.parsedFile) return;
        const newMap = Object.assign({}, state.parsedFile.columnMap);
        document.querySelectorAll('[data-map-field]').forEach(sel => {
            const field = sel.getAttribute('data-map-field');
            const idx = Number(sel.value);
            newMap[field] = idx >= 0 ? [idx] : [];
        });
        state.customMapping = newMap;
        $('columnMapperPanel').classList.add('is-hidden');
        refreshAnalyticsUI();
    }

    function renderSettlementCharts() {
        if (typeof Chart === 'undefined' || !state.analytics) return;
        const s = state.analytics.summary;

        // 1. Fee Breakdown Donut
        const donutCtx = $('settlementDonutChart');
        const donutData = [
            s.commissionFees,
            s.transactionFees,
            s.serviceFees,
            s.shippingLeaks,
            s.totalBirWithholding
        ];
        if (state.charts.donut) {
            state.charts.donut.data.datasets[0].data = donutData;
            state.charts.donut.update('none');
        } else {
            state.charts.donut = new Chart(donutCtx, {
                type: 'doughnut',
                data: {
                    labels: ['Commission Fee', 'Transaction Fee', 'Service / MDV / OPF', 'RTS / Shipping Loss', 'BIR 0.5% Credit'],
                    datasets: [{
                        data: donutData,
                        backgroundColor: ['#ee4d2d', '#f59e0b', '#8b5cf6', '#dc2626', '#0284c7'],
                        borderWidth: 0
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '58%',
                    plugins: {
                        legend: { position: 'right', labels: { boxWidth: 10, font: { size: 11, weight: '600' } } }
                    }
                }
            });
        }

        // 2. SKU Profit Bar Chart (Top 8 SKUs sorted worst-to-best)
        const barCtx = $('skuBarChart');
        const topSkus = state.analytics.skuList.slice(0, 8);
        const barLabels = topSkus.map(x => x.sku.length > 22 ? x.sku.slice(0, 22) + '…' : x.sku);
        const barValues = topSkus.map(x => +x.trueProfit.toFixed(2));
        const barColors = barValues.map(v => v < 0 ? '#dc2626' : '#059669');

        if (state.charts.skuBar) {
            state.charts.skuBar.data.labels = barLabels;
            state.charts.skuBar.data.datasets[0].data = barValues;
            state.charts.skuBar.data.datasets[0].backgroundColor = barColors;
            state.charts.skuBar.update('none');
        } else {
            state.charts.skuBar = new Chart(barCtx, {
                type: 'bar',
                data: {
                    labels: barLabels,
                    datasets: [{
                        label: 'True Net Profit (₱)',
                        data: barValues,
                        backgroundColor: barColors,
                        borderRadius: 6
                    }]
                },
                options: {
                    indexAxis: 'y',
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                        x: { ticks: { font: { size: 11 } } },
                        y: { ticks: { font: { size: 11 } } }
                    }
                }
            });
        }
    }

    function renderSkuTable() {
        const tbody = $('skuTableBody');
        const isPro = M.isProUnlocked();
        const skus = state.analytics.skuList;

        tbody.innerHTML = skus.map((s, idx) => {
            const locked = !isPro && idx >= 5;
            const profitClass = s.trueProfit < 0 ? 'val-neg' : 'val-pos';
            return `
                <tr class="${s.trueProfit < 0 ? 'row-loss' : ''}">
                    <td><strong>${escapeHtml(s.sku)}</strong></td>
                    <td class="num-col">${s.qty}</td>
                    <td class="num-col">${M.formatPHP(s.grossSales)}</td>
                    <td class="num-col">${M.formatPHP(s.totalFees)}</td>
                    <td class="num-col">
                        <input type="number" class="input input-cell" data-cogs-sku="${escapeAttr(s.sku)}" data-cogs-type="cogs" value="${s.unitCogs}" min="0" step="1" ${locked ? 'disabled title="Unlock Pro for unlimited SKUs"' : ''}>
                    </td>
                    <td class="num-col">
                        <input type="number" class="input input-cell" data-cogs-sku="${escapeAttr(s.sku)}" data-cogs-type="packaging" value="${s.unitPack}" min="0" step="1" ${locked ? 'disabled title="Unlock Pro for unlimited SKUs"' : ''}>
                    </td>
                    <td class="num-col ${profitClass}">${M.formatPHP(s.trueProfit, true)}</td>
                    <td class="num-col ${profitClass}">${s.marginPct.toFixed(1)}%</td>
                </tr>
            `;
        }).join('');

        tbody.querySelectorAll('[data-cogs-sku]').forEach(inp => {
            inp.addEventListener('change', function () {
                const sku = this.getAttribute('data-cogs-sku');
                const field = this.getAttribute('data-cogs-type');
                const val = Math.max(0, Number(this.value) || 0);
                const cogsMap = M.loadSkuCogs();
                if (!cogsMap[sku]) cogsMap[sku] = { cogs: 0, packaging: 0 };
                cogsMap[sku][field] = val;
                M.saveSkuCogs(cogsMap);
                refreshAnalyticsUI();
            });
        });
    }

    function renderOrdersTable() {
        const tbody = $('ordersTableBody');
        const isPro = M.isProUnlocked();
        let rows = state.analytics.orders;

        if (state.orderFilter === 'loss') rows = rows.filter(o => o.trueNetProfit < 0);
        if (state.orderFilter === 'rts') rows = rows.filter(o => o.isReturned);

        const visibleLimit = isPro ? rows.length : 5;
        const shown = rows.slice(0, visibleLimit);

        if (shown.length === 0) {
            tbody.innerHTML = `<tr><td colspan="8" class="table-empty-cell">No orders match this filter.</td></tr>`;
        } else {
            tbody.innerHTML = shown.map(o => {
                const pCls = o.trueNetProfit < 0 ? 'val-neg' : 'val-pos';
                const tag = o.isReturned ? ' ↩️' : (o.trueNetProfit < 0 ? ' 🚨' : '');
                return `
                    <tr class="${o.trueNetProfit < 0 ? 'row-loss' : ''}">
                        <td class="num"><code>${escapeHtml(o.orderId)}</code>${tag}</td>
                        <td class="num">${escapeHtml(o.dateStr)}</td>
                        <td>${escapeHtml(o.sku)} <small>(×${o.qty})</small></td>
                        <td class="num-col">${M.formatPHP(o.grossPrice)}</td>
                        <td class="num-col">${M.formatPHP(o.totalFees)}</td>
                        <td class="num-col">${M.formatPHP(o.birWithholding)}</td>
                        <td class="num-col">${M.formatPHP(o.netPayout)}</td>
                        <td class="num-col ${pCls}">${M.formatPHP(o.trueNetProfit, true)}</td>
                    </tr>
                `;
            }).join('');
        }

        const gate = $('ordersProGate');
        if (!isPro && rows.length > 5) {
            $('hiddenOrderCount').textContent = String(rows.length);
            gate.classList.remove('is-hidden');
        } else {
            gate.classList.add('is-hidden');
        }
    }

    function exportCogsJson() {
        const data = JSON.stringify(M.loadSkuCogs(), null, 2);
        downloadBlob(data, 'marginph_sku_cogs_backup.json', 'application/json');
    }

    function exportAuditCsv() {
        if (!state.analytics) return;
        if (!M.isProUnlocked()) {
            openProModal();
            return;
        }
        const headers = ['Order ID', 'Date', 'SKU', 'Qty', 'Gross Sales', 'Seller Discount', 'Refund', 'Total Fees', 'BIR 0.5% Credit', 'Net Payout', 'Total COGS', 'True Net Profit', 'Margin %'];
        const lines = [headers.join(',')];
        state.analytics.orders.forEach(o => {
            lines.push([
                `"${o.orderId}"`,
                `"${o.dateStr}"`,
                `"${o.sku.replace(/"/g, '""')}"`,
                o.qty,
                o.grossPrice.toFixed(2),
                o.sellerDiscount.toFixed(2),
                o.refundAmount.toFixed(2),
                o.totalFees.toFixed(2),
                o.birWithholding.toFixed(2),
                o.netPayout.toFixed(2),
                o.totalCogs.toFixed(2),
                o.trueNetProfit.toFixed(2),
                o.marginPct.toFixed(2)
            ].join(','));
        });
        downloadBlob('\uFEFF' + lines.join('\n'), 'MarginPH_Full_Audit_2026.csv', 'text/csv;charset=utf-8;');
    }

    function downloadBlob(content, filename, mime) {
        const blob = new Blob([content], { type: mime });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    }

    /* ============================================================
       TAB 3: BIR FORM 2307 & TAX HELPER
    ============================================================ */
    function initBirTaxHelper() {
        ['birPeriodMode', 'birTaxpayerType', 'birGrossSales', 'birExpenses', 'birForm2307'].forEach(id => {
            $(id).addEventListener('input', runBirComparison);
            $(id).addEventListener('change', runBirComparison);
        });

        $('printBirBtn').addEventListener('click', () => {
            if (!M.isProUnlocked()) {
                openProModal();
                return;
            }
            window.print();
        });

        runBirComparison();
    }

    function runBirComparison() {
        const mult = $('birPeriodMode').value === 'quarterly' ? 4 : 1;
        const gross = (Number($('birGrossSales').value) || 0) * mult;
        const expenses = (Number($('birExpenses').value) || 0) * mult;
        const form2307 = (Number($('birForm2307').value) || 0) * mult;
        const isPure = $('birTaxpayerType').value === 'pure';

        const r = M.compareBirTaxOptions({
            annualGrossSales: gross,
            annualExpenses: expenses,
            totalForm2307: form2307,
            isPurelySelfEmployed: isPure
        });

        // Sworn Declaration Gauge (₱500,000)
        const swornBar = $('swornProgressBar');
        const swornBadge = $('swornStatusBadge');
        swornBar.style.width = r.swornPctUsed.toFixed(1) + '%';
        swornBar.classList.toggle('is-warn', r.swornPctUsed >= 80 && r.sworndeclExempt);
        swornBar.classList.toggle('is-danger', !r.sworndeclExempt);

        if (r.sworndeclExempt) {
            swornBadge.textContent = '✓ Eligible for 0.5% Exemption';
            swornBadge.className = 'gauge-badge';
            $('swornFootText').textContent = `Annualized Gross (${M.formatPHP(gross)}) is ≤ ₱500,000. Submit a BIR-received Sworn Declaration to Shopee/TikTok before Jan 20 to STOP automatic 0.5% withholding!`;
        } else {
            swornBadge.textContent = 'Subject to 0.5% Withholding';
            swornBadge.className = 'gauge-badge is-warn';
            $('swornFootText').textContent = `Annualized Gross (${M.formatPHP(gross)}) exceeds ₱500,000. Platforms will withhold 0.5% and issue quarterly BIR Form 2307s—claim them as tax credits below!`;
        }

        // VAT Threshold Gauge (₱3,000,000)
        const vatBar = $('vatProgressBar');
        const vatBadge = $('vatStatusBadge');
        vatBar.style.width = r.vatThresholdPct.toFixed(1) + '%';
        vatBar.classList.toggle('is-danger', !r.eligibleFor8Pct);
        if (r.eligibleFor8Pct) {
            vatBadge.textContent = `${r.vatThresholdPct.toFixed(0)}% of ₱3M Limit (Non-VAT)`;
            vatBadge.className = 'gauge-badge';
            $('vatFootText').textContent = `You remain Non-VAT and eligible for the 8% Flat Income Tax option (${M.formatPHP(3000000 - gross)} headroom left).`;
        } else {
            vatBadge.textContent = 'VAT Mandatory (> ₱3M)';
            vatBadge.className = 'gauge-badge is-danger';
            $('vatFootText').textContent = `Annualized gross exceeds ₱3,000,000. 8% Flat Tax is unavailable; VAT registration (12%) applies.`;
        }

        // Populate 3 Tax Cards
        const bestId = r.bestOption.id;
        $('cardTaxFlat8').classList.toggle('is-best', bestId === 'flat8');
        $('cardTaxOsd').classList.toggle('is-best', bestId === 'osd');
        $('cardTaxItemized').classList.toggle('is-best', bestId === 'itemized');

        $('tagFlat8').textContent = bestId === 'flat8' ? '🏆 LOWEST TAX' : 'Option A';
        $('tagOsd').textContent = bestId === 'osd' ? '🏆 LOWEST TAX' : 'Option B';
        $('tagItemized').textContent = bestId === 'itemized' ? '🏆 LOWEST TAX' : 'Option C';

        if (r.flat8.eligible) {
            $('valTaxFlat8').textContent = M.formatPHP(r.flat8.totalTax);
            $('payTaxFlat8').textContent = M.formatPHP(r.flat8.netPayable);
            $('listTaxFlat8').innerHTML = `
                <li>• Taxable Base: ${M.formatPHP(r.flat8.taxable)}</li>
                <li>• 8% Income Tax: ${M.formatPHP(r.flat8.incomeTax)}</li>
                <li>• 3% Percentage Tax: ₱0.00 (Waived)</li>
                <li>• Less Form 2307 Credit: -${M.formatPHP(r.totalForm2307)}</li>
            `;
        } else {
            $('valTaxFlat8').textContent = 'Not Eligible';
            $('payTaxFlat8').textContent = 'N/A (> ₱3M)';
            $('listTaxFlat8').innerHTML = `<li>• Gross sales exceed ₱3,000,000 Non-VAT limit.</li>`;
        }

        $('valTaxOsd').textContent = M.formatPHP(r.osd.totalTax);
        $('payTaxOsd').textContent = M.formatPHP(r.osd.netPayable);
        $('listTaxOsd').innerHTML = `
            <li>• 40% OSD Deduction: -${M.formatPHP(r.osd.deduction)}</li>
            <li>• Graduated Income Tax: ${M.formatPHP(r.osd.incomeTax)}</li>
            <li>• 3% Percentage Tax (2551Q): ${M.formatPHP(r.osd.percentageTax)}</li>
            <li>• Less Form 2307 Credit: -${M.formatPHP(r.totalForm2307)}</li>
        `;

        $('valTaxItemized').textContent = M.formatPHP(r.itemized.totalTax);
        $('payTaxItemized').textContent = M.formatPHP(r.itemized.netPayable);
        $('listTaxItemized').innerHTML = `
            <li>• Actual Expenses Deducted: -${M.formatPHP(r.itemized.deduction)}</li>
            <li>• Graduated Income Tax: ${M.formatPHP(r.itemized.incomeTax)}</li>
            <li>• 3% Percentage Tax (2551Q): ${M.formatPHP(r.itemized.percentageTax)}</li>
            <li>• Less Form 2307 Credit: -${M.formatPHP(r.totalForm2307)}</li>
        `;

        const periodNote = mult === 4 ? ' (annualized from your quarterly input)' : '';
        $('taxRecommendationText').innerHTML =
            `Based on ${M.formatPHP(gross)} gross sales${periodNote}, <strong>${r.bestOption.label}</strong> is your cheapest legal option—saving up to <strong>${M.formatPHP(r.maxSavings)}/year</strong> compared to the highest regime. After applying your <strong>${M.formatPHP(r.totalForm2307)}</strong> in Shopee/TikTok Form 2307 credits, your estimated net cash tax payable is <strong>${M.formatPHP(r.bestOption.netPayable)}/year</strong>.`;
    }

    /* ============================================================
       PRO LICENSE & MAYA QR PH PAYMENT MODAL
    ============================================================ */
    const SUPPORT_EMAIL = 'mdeveloper@kakao.com';

    function initProModal() {
        updateProBadges();
        $('openProBtn').addEventListener('click', openProModal);
        $('closeProModalBtn').addEventListener('click', closeProModal);
        $('proModal').addEventListener('click', (e) => {
            if (e.target === $('proModal')) closeProModal();
        });

        // Plan selection buttons -> update exact peso amount + pre-filled mailto receipt link
        document.querySelectorAll('[data-plan-id]').forEach(btn => {
            btn.addEventListener('click', () => selectProPlan(btn));
        });
        const defaultPlan = document.querySelector('[data-plan-id="quarterly"]');
        if (defaultPlan) selectProPlan(defaultPlan);

        // Copy support email button
        const copyBtn = $('copyPayEmailBtn');
        if (copyBtn) {
            copyBtn.addEventListener('click', () => {
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(SUPPORT_EMAIL).then(() => {
                        copyBtn.textContent = '✓ Copied!';
                        setTimeout(() => { copyBtn.textContent = '📋 Copy Email'; }, 2000);
                    }).catch(() => {
                        prompt('Copy payment receipt email:', SUPPORT_EMAIL);
                    });
                } else {
                    prompt('Copy payment receipt email:', SUPPORT_EMAIL);
                }
            });
        }

        $('activateKeyBtn').addEventListener('click', () => {
            const val = $('licenseKeyInput').value;
            const fb = $('licenseFeedback');
            if (M.activateLicenseKey(val)) {
                fb.textContent = '✓ Pro license activated! All features unlocked.';
                fb.className = 'license-feedback is-ok';
                updateProBadges();
                if (state.parsedFile) refreshAnalyticsUI();
            } else {
                fb.textContent = 'Invalid license key. Please check your confirmation email or contact ' + SUPPORT_EMAIL;
                fb.className = 'license-feedback is-err';
            }
        });

        $('deactivateProBtn').addEventListener('click', () => {
            M.deactivateLicenseKey();
            updateProBadges();
            if (state.parsedFile) refreshAnalyticsUI();
        });
    }

    function selectProPlan(btn) {
        document.querySelectorAll('[data-plan-id]').forEach(b => b.classList.remove('is-selected'));
        btn.classList.add('is-selected');

        const planName = btn.getAttribute('data-plan-name') || 'Quarterly (BIR Cycle)';
        const amount = Number(btn.getAttribute('data-plan-amount') || 499);
        const amountStr = '₱' + amount.toLocaleString('en-PH');

        $('selectedPlanLabel').textContent = `${planName} — ${amountStr}`;
        $('selectedPlanExactAmt').textContent = amountStr;

        const refCode = getReferralCode();
        const refLine = refCode ? `- Partner / Coach Ref Code: ${refCode}\n` : '';
        const subject = encodeURIComponent(`[MarginPH Pro] Payment Receipt — ${planName} (${amountStr})${refCode ? ' [REF:' + refCode + ']' : ''}`);
        const body = encodeURIComponent(
            `Hi MarginPH Team,\n\n` +
            `I just paid for MarginPH Pro via Maya / QR Ph (InstaPay).\n\n` +
            `- Selected Plan: ${planName} (${amountStr})\n` +
            refLine +
            `- Payment App Used (Maya / GCash / Bank): \n` +
            `- Reference Number: \n` +
            `- Email for License Key: \n\n` +
            `(Please attach your transfer screenshot to this email. Thank you!)`
        );
        $('sendReceiptMailBtn').setAttribute('href', `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`);
    }

    /* ============================================================
       VIRAL SHAREABLE FEE SHOCK CARD (1080x1080 CANVAS PNG)
    ============================================================ */
    function initShockCardModal() {
        const openBtn = $('shareShockCardBtn');
        const closeBtn = $('closeShockModalBtn');
        const modal = $('shockCardModal');
        const hideChk = $('chkHideExactPesos');
        const dlBtn = $('downloadShockPngBtn');

        if (openBtn) {
            openBtn.addEventListener('click', () => {
                if (!state.analytics) return;
                modal.classList.remove('is-hidden');
                drawShockCardCanvas();
            });
        }
        if (closeBtn) closeBtn.addEventListener('click', () => modal.classList.add('is-hidden'));
        if (modal) {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) modal.classList.add('is-hidden');
            });
        }
        if (hideChk) hideChk.addEventListener('change', drawShockCardCanvas);
        if (dlBtn) {
            dlBtn.addEventListener('click', () => {
                const canvas = $('shockCardCanvas');
                if (!canvas) return;
                const a = document.createElement('a');
                a.href = canvas.toDataURL('image/png');
                a.download = 'MarginPH_Fee_Shock_Card.png';
                document.body.appendChild(a);
                a.click();
                a.remove();
            });
        }
    }

    function drawShockCardCanvas() {
        const canvas = $('shockCardCanvas');
        if (!canvas || !state.analytics) return;
        const ctx = canvas.getContext('2d');
        const W = 1080;
        const H = 1080;
        const a = state.analytics;
        const s = a.summary;
        const hidePesos = $('chkHideExactPesos') ? $('chkHideExactPesos').checked : true;
        const platLabel = a.platform === 'tiktok' ? 'TikTok Shop PH' : 'Shopee PH';

        // Background Gradient (Deep Slate Fintech)
        const bg = ctx.createLinearGradient(0, 0, W, H);
        bg.addColorStop(0, '#0b1120');
        bg.addColorStop(1, '#111827');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // Top Accent Bar
        const topGrad = ctx.createLinearGradient(0, 0, W, 0);
        topGrad.addColorStop(0, '#ee4d2d');
        topGrad.addColorStop(0.5, '#f59e0b');
        topGrad.addColorStop(1, '#059669');
        ctx.fillStyle = topGrad;
        ctx.fillRect(0, 0, W, 14);

        // Brand Pill
        roundRect(ctx, 72, 68, 250, 56, 28, 'rgba(16, 185, 129, 0.16)', 'rgba(16, 185, 129, 0.45)');
        ctx.fillStyle = '#34d399';
        ctx.font = '800 26px Inter, sans-serif';
        ctx.fillText('₱  MarginPH 2026', 100, 105);

        // Privacy Pill
        roundRect(ctx, 640, 68, 368, 56, 28, 'rgba(255,255,255,0.06)', 'rgba(255,255,255,0.16)');
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '700 22px Inter, sans-serif';
        ctx.fillText('🔒 Privacy-Safe Seller Reality', 672, 104);

        // Headline
        ctx.fillStyle = '#f8fafc';
        ctx.font = '900 54px Inter, sans-serif';
        ctx.fillText(platLabel + ' took', 72, 225);

        ctx.fillStyle = '#f87171';
        ctx.font = '900 124px Inter, sans-serif';
        ctx.fillText(s.effectiveFeeRate.toFixed(1) + '%', 72, 355);

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '700 40px Inter, sans-serif';
        ctx.fillText('of my gross sales in fees & deductions.', 72, 422);

        // Alert Callout Card
        roundRect(ctx, 72, 470, 936, 118, 22, 'rgba(239, 68, 68, 0.14)', 'rgba(239, 68, 68, 0.45)');
        ctx.fillStyle = '#fca5a5';
        ctx.font = '800 32px Inter, sans-serif';
        const alertLine = s.lossOrderCount > 0
            ? `🚨 ${s.lossOrderCount} out of ${s.orderCount} orders LOST money (${s.returnedCount} RTS/Returns)`
            : `✅ Checked ${s.orderCount} orders — 0 loss-making orders detected!`;
        ctx.fillText(alertLine, 108, 540);

        // 3 Metric Cards
        const grossText = hidePesos ? '₱ •••,••• (Hidden)' : M.formatPHP(s.grossSales);
        const feeText = hidePesos ? s.effectiveFeeRate.toFixed(1) + '% Deducted' : M.formatPHP(s.totalPlatformFees);
        const profitText = hidePesos ? s.netMarginPct.toFixed(1) + '% Net Margin' : M.formatPHP(s.totalTrueProfit, true);

        const cards = [
            { label: 'GROSS SALES', val: grossText, color: '#f8fafc' },
            { label: 'PLATFORM FEES', val: feeText, color: '#fbbf24' },
            { label: 'TRUE NET MARGIN', val: profitText, color: s.netMarginPct >= 0 ? '#34d399' : '#f87171' }
        ];

        cards.forEach((c, idx) => {
            const cx = 72 + idx * 320;
            roundRect(ctx, cx, 622, 296, 160, 20, 'rgba(255,255,255,0.04)', 'rgba(255,255,255,0.12)');
            ctx.fillStyle = '#94a3b8';
            ctx.font = '800 20px Inter, sans-serif';
            ctx.fillText(c.label, cx + 26, 672);
            ctx.fillStyle = c.color;
            ctx.font = '900 32px Inter, sans-serif';
            ctx.fillText(c.val, cx + 26, 738);
        });

        // Stacked Horizontal Fee Bar
        const barY = 824;
        const barW = 936;
        const barH = 44;
        const totalForBar = Math.max(1, s.grossSales);
        const segs = [
            { val: Math.max(0, s.totalTrueProfit), color: '#10b981', name: 'Net Profit' },
            { val: Math.max(0, s.totalCogs), color: '#64748b', name: 'COGS' },
            { val: Math.max(0, s.totalPlatformFees), color: '#ef4444', name: 'Platform Fees' },
            { val: Math.max(0, s.totalBirWithholding), color: '#38bdf8', name: 'BIR 0.5%' }
        ];
        let curX = 72;
        segs.forEach(seg => {
            const w = Math.max(4, (seg.val / totalForBar) * barW);
            ctx.fillStyle = seg.color;
            ctx.fillRect(curX, barY, Math.min(w, 72 + barW - curX), barH);
            curX += w;
        });

        // Legend row
        const legX = [72, 310, 520, 810];
        segs.forEach((seg, idx) => {
            const pct = ((seg.val / totalForBar) * 100).toFixed(1) + '%';
            ctx.fillStyle = seg.color;
            ctx.fillRect(legX[idx], 892, 18, 18);
            ctx.fillStyle = '#cbd5e1';
            ctx.font = '700 22px Inter, sans-serif';
            ctx.fillText(`${seg.name} ${pct}`, legX[idx] + 28, 909);
        });

        // Footer Viral Watermark
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(72, 956, 936, 2);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 24px Inter, sans-serif';
        ctx.fillText('Checked free & 100% offline in browser at', 72, 1018);
        ctx.fillStyle = '#34d399';
        ctx.font = '900 32px Inter, sans-serif';
        ctx.fillText('marginph.pages.dev', 625, 1020);
    }

    function roundRect(ctx, x, y, w, h, r, fill, stroke) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
        if (fill) {
            ctx.fillStyle = fill;
            ctx.fill();
        }
        if (stroke) {
            ctx.strokeStyle = stroke;
            ctx.lineWidth = 2;
            ctx.stroke();
        }
    }

    function openProModal() {
        updateProBadges();
        $('proModal').classList.remove('is-hidden');
    }

    function closeProModal() {
        $('proModal').classList.add('is-hidden');
    }

    function updateProBadges() {
        const isPro = M.isProUnlocked();
        const btn = $('openProBtn');
        btn.classList.toggle('is-pro-active', isPro);
        $('proBtnLabel').textContent = isPro ? '✓ Pro Active' : '👑 Unlock Pro';
        $('proActiveBar').classList.toggle('is-hidden', !isPro);
    }

    function escapeHtml(str) {
        return String(str || '').replace(/[&<>"']/g, c => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        })[c]);
    }

    function escapeAttr(str) {
        return escapeHtml(str);
    }
})();
