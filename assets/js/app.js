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
        updateChartThemeColors(theme);
    }

    function getChartTextColor(theme) {
        const t = theme || document.documentElement.getAttribute('data-theme') || 'light';
        return t === 'dark' ? '#cbd5e1' : '#475569';
    }

    function updateChartThemeColors(theme) {
        const txt = getChartTextColor(theme);
        ['unit', 'donut', 'skuBar'].forEach(key => {
            const ch = state.charts[key];
            if (!ch) return;
            if (ch.options.plugins && ch.options.plugins.legend && ch.options.plugins.legend.labels) {
                ch.options.plugins.legend.labels.color = txt;
            }
            if (ch.options.scales) {
                if (ch.options.scales.x && ch.options.scales.x.ticks) ch.options.scales.x.ticks.color = txt;
                if (ch.options.scales.y && ch.options.scales.y.ticks) ch.options.scales.y.ticks.color = txt;
            }
            ch.update('none');
        });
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
            'chkMdv', 'chkSfpPlus', 'chkLiveXtra', 'chkSpayLater', 'chkBirCwt', 'targetMarginRange'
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
            $('chkMdv').checked = true;
            $('chkSfpPlus').checked = true;
            $('chkLiveXtra').checked = false;
            $('chkSpayLater').checked = false;
            $('chkBirCwt').checked = true;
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

        // Toggle Shopee-only vs TikTok-only chips
        $('wrapLiveXtra').classList.toggle('is-hidden', platform === 'tiktok');
        $('wrapSpayLater').classList.toggle('is-hidden', platform === 'tiktok');
        $('wrapSfpPlus').classList.toggle('is-hidden', platform !== 'tiktok');
        $('lblMdvToggle').textContent = platform === 'tiktok'
            ? 'Voucher Xtra Service Fee (4%)'
            : 'Mega Discount (MDV 4%, cap ₱200)';
        const progLbl = $('lblProgFeeRow');
        if (progLbl) {
            progLbl.textContent = platform === 'tiktok'
                ? 'Voucher Xtra Program (4%)'
                : 'Optional Programs (MDV/Live/SPay)';
        }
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
            enableSfpPlus: $('chkSfpPlus') ? $('chkSfpPlus').checked : false,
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
                        labels: { boxWidth: 10, color: getChartTextColor(), font: { size: 11, weight: '600' } }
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
        $('reportHeadersBtn').addEventListener('click', openHeadersReportEmail);
        $('copyHeadersOnlyBtn').addEventListener('click', copyHeadersOnlyToClipboard);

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
                alert('Could not parse file: ' + err.message + '\n\nNeed help? Email ONLY your column header names (no sales data) to ' + SUPPORT_EMAIL + ' and we will add support!');
            }
        };
        reader.readAsArrayBuffer(file);
    }

    function buildHeadersOnlySummary() {
        if (!state.parsedFile) return '';
        const pf = state.parsedFile;
        const ext = (pf.fileName.split('.').pop() || 'xlsx').toLowerCase();
        const headerLines = (pf.headers || [])
            .map((h, i) => `${i + 1}. ${String(h || '(blank)').trim()}`)
            .join('\n');
        return (
            `Hi MarginPH Team,\n\n` +
            `Please add or improve automatic column mapping for my export format.\n` +
            `(Privacy Note: This report contains ONLY column header names — ZERO sales numbers, ZERO order IDs, ZERO customer data.)\n\n` +
            `- File Type: .${ext}\n` +
            `- Detected Platform: ${pf.platform}\n` +
            `- Sheet Name: ${pf.sheetName}\n\n` +
            `Column Headers:\n${headerLines}\n\n` +
            `Notes (what looked wrong, if any): \n`
        );
    }

    function openHeadersReportEmail() {
        if (!state.parsedFile) return;
        const bodyText = buildHeadersOnlySummary();
        const subject = encodeURIComponent(`[MarginPH Format Request] ${state.parsedFile.platform.toUpperCase()} Column Headers Only`);
        const body = encodeURIComponent(bodyText);
        // Also reveal mapper panel so webmail users see the Copy Headers button
        $('columnMapperPanel').classList.remove('is-hidden');
        location.href = `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`;
    }

    function copyHeadersOnlyToClipboard() {
        if (!state.parsedFile) return;
        const text = `To: ${SUPPORT_EMAIL}\n\n` + buildHeadersOnlySummary();
        const btn = $('copyHeadersOnlyBtn');
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(() => {
                btn.textContent = '✓ Headers Copied! Email to mdeveloper@kakao.com';
                setTimeout(() => { btn.textContent = '📋 Copy Headers Only'; }, 3000);
            }).catch(() => {
                prompt('Copy headers only (no sales data) and email to ' + SUPPORT_EMAIL, text);
            });
        } else {
            prompt('Copy headers only (no sales data) and email to ' + SUPPORT_EMAIL, text);
        }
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
            return `<div class="field"><label for="map_${f.key}">${f.label}</label><select id="map_${f.key}" name="map_${f.key}" class="input" data-map-field="${f.key}">${opts}</select></div>`;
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
                        legend: { position: 'right', labels: { boxWidth: 10, color: getChartTextColor(), font: { size: 11, weight: '600' } } }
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
                        x: { ticks: { color: getChartTextColor(), font: { size: 11 } } },
                        y: { ticks: { color: getChartTextColor(), font: { size: 11 } } }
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
                        <input type="number" name="cogs_${idx}" aria-label="Unit COGS for ${escapeAttr(s.sku)}" class="input input-cell" data-cogs-sku="${escapeAttr(s.sku)}" data-cogs-type="cogs" value="${s.unitCogs}" min="0" step="1" ${locked ? 'disabled title="Unlock Pro for unlimited SKUs"' : ''}>
                    </td>
                    <td class="num-col">
                        <input type="number" name="pack_${idx}" aria-label="Packaging cost for ${escapeAttr(s.sku)}" class="input input-cell" data-cogs-sku="${escapeAttr(s.sku)}" data-cogs-type="packaging" value="${s.unitPack}" min="0" step="1" ${locked ? 'disabled title="Unlock Pro for unlimited SKUs"' : ''}>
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
        ['birPeriodMode', 'birTaxpayerType', 'birAnnualSalary', 'birGrossSales', 'birExpenses', 'birForm2307'].forEach(id => {
            const el = $(id);
            if (!el) return;
            el.addEventListener('input', runBirComparison);
            el.addEventListener('change', runBirComparison);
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
        const annualSalary = Number($('birAnnualSalary') ? $('birAnnualSalary').value : 0) || 0;

        if ($('wrapMixedSalary')) {
            $('wrapMixedSalary').classList.toggle('is-hidden', isPure);
        }

        const r = M.compareBirTaxOptions({
            annualGrossSales: gross,
            annualExpenses: expenses,
            totalForm2307: form2307,
            isPurelySelfEmployed: isPure,
            annualCompensation: annualSalary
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

        const bizTaxLineOsd = r.eligibleFor8Pct
            ? `• 3% Percentage Tax (2551Q): ${M.formatPHP(r.osd.percentageTax)}`
            : `• ⚠️ 12% VAT Applies (Output − Input VAT)`;
        const bizTaxLineItem = r.eligibleFor8Pct
            ? `• 3% Percentage Tax (2551Q): ${M.formatPHP(r.itemized.percentageTax)}`
            : `• ⚠️ 12% VAT Applies (Output − Input VAT)`;
        const mixedLabel = isPure ? '' : ' (stacked on salary)';

        $('valTaxOsd').textContent = M.formatPHP(r.osd.totalTax);
        $('payTaxOsd').textContent = M.formatPHP(r.osd.netPayable);
        $('listTaxOsd').innerHTML = `
            <li>• 40% OSD Deduction: -${M.formatPHP(r.osd.deduction)}</li>
            <li>• Graduated Income Tax${mixedLabel}: ${M.formatPHP(r.osd.incomeTax)}</li>
            <li>${bizTaxLineOsd}</li>
            <li>• Less Form 2307 (Income Tax only): -${M.formatPHP(Math.min(r.osd.incomeTax, r.totalForm2307))}</li>
        `;

        $('valTaxItemized').textContent = M.formatPHP(r.itemized.totalTax);
        $('payTaxItemized').textContent = M.formatPHP(r.itemized.netPayable);
        $('listTaxItemized').innerHTML = `
            <li>• Actual Expenses Deducted: -${M.formatPHP(r.itemized.deduction)}</li>
            <li>• Graduated Income Tax${mixedLabel}: ${M.formatPHP(r.itemized.incomeTax)}</li>
            <li>${bizTaxLineItem}</li>
            <li>• Less Form 2307 (Income Tax only): -${M.formatPHP(Math.min(r.itemized.incomeTax, r.totalForm2307))}</li>
        `;

        const periodNote = mult === 4 ? ' (annualized from your quarterly input)' : '';
        const vatCaveat = r.eligibleFor8Pct ? '' : ' Note: Because gross sales exceed ₱3,000,000, separate 12% VAT compliance (Output VAT minus Input VAT) also applies.';
        $('taxRecommendationText').innerHTML =
            `Based on ${M.formatPHP(gross)} gross sales${periodNote}, <strong>${r.bestOption.label}</strong> is your cheapest legal option—saving up to <strong>${M.formatPHP(r.maxSavings)}/year</strong> compared to the highest regime. After applying your <strong>${M.formatPHP(r.totalForm2307)}</strong> in Shopee/TikTok Form 2307 credits against Income Tax, your estimated net cash tax payable is <strong>${M.formatPHP(r.bestOption.netPayable)}/year</strong>.${vatCaveat}`;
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
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

        // Match exact MarginPH website design tokens
        const C = isDark ? {
            pageBg: '#0b1120',
            cardBg: '#111827',
            surfaceBg: '#1e293b',
            border: '#273449',
            textMain: '#f8fafc',
            textSub: '#cbd5e1',
            textMuted: '#94a3b8',
            brand: '#10b981',
            brandSoft: 'rgba(16, 185, 129, 0.14)',
            brandBorder: 'rgba(16, 185, 129, 0.35)',
            danger: '#f87171',
            dangerSoft: 'rgba(239, 68, 68, 0.14)',
            dangerBorder: 'rgba(239, 68, 68, 0.38)',
            amber: '#fbbf24',
            sky: '#38bdf8'
        } : {
            pageBg: '#f1f5f9',
            cardBg: '#ffffff',
            surfaceBg: '#f8fafc',
            border: '#e2e8f0',
            textMain: '#0f172a',
            textSub: '#475569',
            textMuted: '#64748b',
            brand: '#059669',
            brandSoft: 'rgba(5, 150, 105, 0.10)',
            brandBorder: 'rgba(5, 150, 105, 0.30)',
            danger: '#dc2626',
            dangerSoft: 'rgba(220, 38, 38, 0.08)',
            dangerBorder: 'rgba(220, 38, 38, 0.28)',
            amber: '#d97706',
            sky: '#0284c7'
        };

        // Helper: draw text guaranteed to fit within maxWidth
        function fitText(text, x, y, maxWidth, fontWeight, startSize, color, align) {
            let size = startSize;
            ctx.fillStyle = color;
            ctx.textAlign = align || 'left';
            while (size > 14) {
                ctx.font = `${fontWeight} ${size}px Inter, -apple-system, BlinkMacSystemFont, sans-serif`;
                if (ctx.measureText(text).width <= maxWidth) break;
                size -= 2;
            }
            ctx.fillText(text, x, y);
            ctx.textAlign = 'left';
            return size;
        }

        // Helper: dynamically sized pill badge so text NEVER overflows
        function drawPill(text, x, y, height, fontWeight, fontSize, bg, border, textColor, alignRight) {
            ctx.font = `${fontWeight} ${fontSize}px Inter, -apple-system, BlinkMacSystemFont, sans-serif`;
            const padX = 22;
            const tw = ctx.measureText(text).width;
            const pw = tw + padX * 2;
            const px = alignRight ? (x - pw) : x;
            roundRect(ctx, px, y, pw, height, height / 2, bg, border);
            ctx.fillStyle = textColor;
            ctx.textBaseline = 'middle';
            ctx.fillText(text, px + padX, y + height / 2 + 1);
            ctx.textBaseline = 'alphabetic';
            return { x: px, width: pw };
        }

        // 1. Page Background + Outer Main White Card (Exact MarginPH aesthetic)
        ctx.fillStyle = C.pageBg;
        ctx.fillRect(0, 0, W, H);

        roundRect(ctx, 44, 44, W - 88, H - 88, 32, C.cardBg, C.border, 2);

        // 2. Top Brand Header (Exact ₱ gradient icon + MarginPH + dynamic pills)
        const brandX = 92;
        const brandY = 88;
        const markGrad = ctx.createLinearGradient(brandX, brandY, brandX + 52, brandY + 52);
        markGrad.addColorStop(0, '#059669');
        markGrad.addColorStop(1, '#0284c7');
        roundRect(ctx, brandX, brandY, 52, 52, 14, markGrad, null);
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 30px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('₱', brandX + 26, brandY + 27);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';

        ctx.font = '900 34px Inter, sans-serif';
        ctx.fillStyle = C.textMain;
        ctx.fillText('Margin', brandX + 66, brandY + 37);
        const marginW = ctx.measureText('Margin').width;
        ctx.fillStyle = C.brand;
        ctx.fillText('PH', brandX + 66 + marginW, brandY + 37);
        const phW = ctx.measureText('PH').width;

        drawPill('2026 PH Rates', brandX + 66 + marginW + phW + 16, brandY + 8, 36, '800', 18, C.brandSoft, C.brandBorder, C.brand, false);
        drawPill('🔒 100% Browser-Local', W - 92, brandY + 8, 36, '700', 18, C.surfaceBg, C.border, C.textSub, true);

        // Subtle header divider
        ctx.fillStyle = C.border;
        ctx.fillRect(92, 166, W - 184, 2);

        // 3. Hero Row: Left Stat + Right Live Donut Chart
        const platColor = a.platform === 'tiktok' ? (isDark ? '#f8fafc' : '#111827') : '#ee4d2d';
        drawPill(platLabel.toUpperCase() + ' SETTLEMENT AUDIT', 92, 196, 36, '800', 16, platColor, null, '#ffffff', false);

        fitText('Platform fees & deductions ate', 92, 276, 540, '700', 30, C.textSub);
        fitText(s.effectiveFeeRate.toFixed(1) + '%', 92, 396, 520, '900', 118, C.danger);
        fitText('of gross sales across ' + s.orderCount + ' orders.', 92, 444, 540, '600', 26, C.textMuted);

        // Right-side Crisp Donut Chart (matching dashboard colors)
        const donutCx = 820;
        const donutCy = 326;
        const donutR = 112;
        const donutLine = 38;
        const donutSegs = [
            { val: Math.max(0, s.commissionFees), color: '#ee4d2d' },
            { val: Math.max(0, s.transactionFees), color: '#f59e0b' },
            { val: Math.max(0, s.serviceFees), color: '#8b5cf6' },
            { val: Math.max(0, s.shippingLeaks), color: '#dc2626' },
            { val: Math.max(0, s.totalBirWithholding), color: '#0284c7' }
        ];
        const donutTotal = donutSegs.reduce((acc, x) => acc + x.val, 0);
        if (donutTotal > 0) {
            let startAngle = -Math.PI / 2;
            donutSegs.forEach(seg => {
                if (seg.val <= 0) return;
                const slice = (seg.val / donutTotal) * Math.PI * 2;
                ctx.beginPath();
                ctx.arc(donutCx, donutCy, donutR, startAngle, startAngle + slice);
                ctx.strokeStyle = seg.color;
                ctx.lineWidth = donutLine;
                ctx.stroke();
                startAngle += slice;
            });
        } else {
            ctx.beginPath();
            ctx.arc(donutCx, donutCy, donutR, 0, Math.PI * 2);
            ctx.strokeStyle = C.border;
            ctx.lineWidth = donutLine;
            ctx.stroke();
        }
        // Center text inside donut
        ctx.textAlign = 'center';
        ctx.fillStyle = C.textMuted;
        ctx.font = '700 18px Inter, sans-serif';
        ctx.fillText('TOTAL FEES', donutCx, donutCy - 8);
        ctx.fillStyle = C.textMain;
        ctx.font = '900 32px Inter, sans-serif';
        ctx.fillText(s.effectiveFeeRate.toFixed(1) + '%', donutCx, donutCy + 28);
        ctx.textAlign = 'left';

        // 4. Alert Banner (matches website's shock-banner exactly)
        const hasLoss = s.lossOrderCount > 0;
        roundRect(
            ctx, 92, 486, W - 184, 86, 18,
            hasLoss ? C.dangerSoft : C.brandSoft,
            hasLoss ? C.dangerBorder : C.brandBorder,
            2
        );
        const alertMsg = hasLoss
            ? `🚨 Payout Illusion Alert: ${s.lossOrderCount} of ${s.orderCount} orders LOST money (${s.returnedCount} RTS/Returns)`
            : `✅ Healthy Margin Check: All ${s.orderCount} orders profitable after platform fees & COGS`;
        fitText(alertMsg, 122, 538, W - 244, '800', 25, hasLoss ? C.danger : C.brand);

        // 5. Three Clean Dashboard KPI Cards (matching website colored left border)
        const kpiY = 604;
        const kpiH = 152;
        const kpiGap = 22;
        const kpiW = (W - 184 - kpiGap * 2) / 3;

        const kpiCards = [
            {
                label: 'GROSS SALES',
                val: hidePesos ? '₱ •••,•••' : M.formatPHP(s.grossSales),
                sub: hidePesos ? 'Hidden for privacy' : `${s.orderCount} orders total`,
                accent: C.sky,
                valColor: C.textMain
            },
            {
                label: 'PLATFORM DEDUCTIONS',
                val: hidePesos ? s.effectiveFeeRate.toFixed(1) + '%' : M.formatPHP(s.totalPlatformFees),
                sub: 'Commission, Tx, OPF & MDV',
                accent: C.amber,
                valColor: C.amber
            },
            {
                label: hidePesos ? 'TRUE NET MARGIN' : 'TRUE NET PROFIT',
                val: hidePesos ? (s.netMarginPct >= 0 ? '+' : '') + s.netMarginPct.toFixed(1) + '%' : M.formatPHP(s.totalTrueProfit, true),
                sub: hidePesos ? 'After fees & COGS' : `${s.netMarginPct.toFixed(1)}% Net Margin`,
                accent: s.netMarginPct >= 0 ? C.brand : C.danger,
                valColor: s.netMarginPct >= 0 ? C.brand : C.danger
            }
        ];

        kpiCards.forEach((k, idx) => {
            const kx = 92 + idx * (kpiW + kpiGap);
            roundRect(ctx, kx, kpiY, kpiW, kpiH, 16, C.surfaceBg, C.border, 1.5);
            // Colored left bar
            roundRect(ctx, kx, kpiY, 8, kpiH, 4, k.accent, null);
            fitText(k.label, kx + 26, kpiY + 40, kpiW - 44, '800', 17, C.textMuted);
            fitText(k.val, kx + 26, kpiY + 96, kpiW - 44, '900', 38, k.valColor);
            fitText(k.sub, kx + 26, kpiY + 130, kpiW - 44, '600', 17, C.textMuted);
        });

        // 6. 100%-Normalized Edge-to-Edge Stacked Breakdown Bar
        const barX = 92;
        const barY = 796;
        const barW = W - 184;
        const barH = 34;

        const profitAmt = Math.max(0, s.totalTrueProfit);
        const cogsAmt = Math.max(0, s.totalCogs);
        const feesAmt = Math.max(0, s.totalPlatformFees);
        const birAmt = Math.max(0, s.totalBirWithholding);
        const barSum = Math.max(1, profitAmt + cogsAmt + feesAmt + birAmt);

        const segs = [
            { val: profitAmt, color: '#059669', name: 'Net Profit' },
            { val: cogsAmt, color: '#64748b', name: 'COGS' },
            { val: feesAmt, color: '#ee4d2d', name: 'Platform Fees' },
            { val: birAmt, color: '#0284c7', name: 'BIR 2307' }
        ];

        // Clip rounded pill for the stacked bar so ends are crisp
        ctx.save();
        ctx.beginPath();
        const br = 12;
        ctx.moveTo(barX + br, barY);
        ctx.arcTo(barX + barW, barY, barX + barW, barY + barH, br);
        ctx.arcTo(barX + barW, barY + barH, barX, barY + barH, br);
        ctx.arcTo(barX, barY + barH, barX, barY, br);
        ctx.arcTo(barX, barY, barX + barW, barY, br);
        ctx.closePath();
        ctx.clip();

        let curX = barX;
        segs.forEach((seg, idx) => {
            const w = (idx === segs.length - 1) ? (barX + barW - curX) : Math.round((seg.val / barSum) * barW);
            ctx.fillStyle = seg.color;
            ctx.fillRect(curX, barY, Math.max(0, w), barH);
            curX += Math.max(0, w);
        });
        ctx.restore();

        // Evenly distributed 4-column legend row (guaranteed zero overlap)
        const legColW = barW / 4;
        segs.forEach((seg, idx) => {
            const lx = barX + idx * legColW;
            const pct = ((seg.val / Math.max(1, s.grossSales)) * 100).toFixed(1) + '%';
            roundRect(ctx, lx, 850, 16, 16, 4, seg.color, null);
            fitText(`${seg.name} ${pct}`, lx + 24, 864, legColW - 30, '700', 19, C.textSub);
        });

        // 7. Clean Footer Bar with Viral URL Pill
        ctx.fillStyle = C.border;
        ctx.fillRect(92, 906, W - 184, 2);

        fitText('Check your own Shopee / TikTok Excel free & offline:', 92, 964, 560, '600', 22, C.textMuted);
        drawPill('marginph.pages.dev', W - 92, 928, 56, '900', 26, C.brand, null, '#ffffff', true);
    }

    function roundRect(ctx, x, y, w, h, r, fill, stroke, lineWidth) {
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
            ctx.lineWidth = lineWidth || 2;
            ctx.stroke();
        }
    }

    function openProModal() {
        updateProBadges();
        const qrImg = $('mayaQrImg');
        if (qrImg && !qrImg.getAttribute('src')) {
            qrImg.setAttribute('src', qrImg.getAttribute('data-src') || 'assets/img/maya-qr.png');
        }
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
