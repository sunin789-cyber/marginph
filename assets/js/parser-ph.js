/**
 * MarginPH — 100% Client-Side Shopee PH & TikTok Shop PH Excel/CSV Settlement Parser
 * Parses .xlsx, .xls, and .csv completely inside the browser using SheetJS.
 * Zero bytes uploaded to any server.
 */

window.MarginPH = window.MarginPH || {};

(function (ns) {
    'use strict';

    const STORAGE_COGS_KEY = 'marginph_sku_cogs_v1';
    const STORAGE_PRO_KEY = 'marginph_pro_license_v1';

    // Known header matchers for Shopee PH (Order Income / My Income) and TikTok Shop PH (Settlement)
    const HEADER_PATTERNS = {
        orderId: ['order id', 'order/adjustment id', 'order number', 'order sn', 'parent order id', 'order_id'],
        viewBy: ['view by', 'row type', 'type'],
        date: ['payout completed date', 'order settled time', 'settlement time', 'order creation date', 'order created time', 'released date', 'date'],
        sku: ['sku name', 'product name', 'seller sku', 'variation name', 'sku', 'item name'],
        quantity: ['quantity', 'qty', 'item quantity', 'units'],
        grossPrice: ['merchandise subtotal', 'original product price', 'subtotal before seller discounts', 'subtotal before discounts', 'gross item price', 'total product price', 'product price', 'total revenue', 'subtotal after seller discounts', 'gross sales', 'original price'],
        sellerDiscount: ['product discount from seller', 'seller discount', 'seller discounts', 'seller absorbed discount', 'vouchers sponsored by seller', 'voucher sponsored by seller', 'seller voucher', 'seller coin cashback', 'seller absorbed coin cashback'],
        refundAmount: ['refund amount', 'return refund amount', 'refund subtotal before seller discounts', 'buyer refund', 'refund'],
        commissionFee: ['tiktok shop commission fee', 'platform commission fee', 'commission fee', 'ams commission fee', 'ams commission', 'marketplace commission', 'referral fee', 'affiliate commission'],
        transactionFee: ['transaction fee', 'payment fee', 'payment processing fee'],
        serviceFee: ['service fee', 'shipping service fee', 'sfp service fee', 'sfp plus', 'voucher xtra service fee', 'voucher xtra', 'free shipping fee', 'shipping fee program', 'program fee', 'seller growth', 'order processing fee', 'dynamic commission', 'mdv fee', 'live xtra'],
        shippingGap: ['reverse shipping fee', 'shipping fee charged by logistics', 'shipping fee charged by logistic provider', 'actual shipping fee', 'seller shipping fee'],
        shippingPaidByBuyer: ['shipping fee paid by buyer', 'buyer paid shipping fee', 'customer shipping fee'],
        shippingRebate: ['shipping rebate', 'shipping fee rebate', 'shipping fee subsidy', 'platform shipping subsidy'],
        birWithholding: ['withholding tax', 'bir withholding', 'creditable withholding', 'cwt', 'tax withheld', '2307'],
        netPayout: ['total released amount', 'total settlement amount', 'total released', 'escrow amount', 'net payout', 'settlement amount', 'net income']
    };

    // Single-column fields (must pick ONLY the best priority match to never double-count)
    const SINGLE_MATCH_FIELDS = new Set(['orderId', 'viewBy', 'date', 'sku', 'quantity', 'grossPrice', 'refundAmount', 'birWithholding', 'netPayout']);

    function normalizeHeader(h) {
        return String(h || '').toLowerCase().replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
    }

    function parseNumeric(val) {
        if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
        if (val === null || val === undefined) return 0;
        const cleaned = String(val).replace(/[₱$,\sPHPphp]/g, '').replace(/^\((.+)\)$/, '-$1').trim();
        const num = parseFloat(cleaned);
        return Number.isFinite(num) ? num : 0;
    }

    /**
     * Find the real header row (Shopee & TikTok Excel exports often have 2-6 metadata rows before the header row)
     */
    function detectHeaderRowIndex(rows) {
        let bestIdx = 0;
        let bestScore = -1;
        const maxScan = Math.min(rows.length, 20);

        for (let i = 0; i < maxScan; i++) {
            const row = rows[i];
            if (!Array.isArray(row)) continue;
            const normCells = row.map(normalizeHeader).filter(Boolean);
            if (normCells.length < 3) continue;

            let score = 0;
            for (const key in HEADER_PATTERNS) {
                const patterns = HEADER_PATTERNS[key];
                if (normCells.some(c => patterns.some(p => c.includes(p)))) {
                    score += (key === 'orderId' || key === 'netPayout' || key === 'commissionFee') ? 3 : 1;
                }
            }
            if (score > bestScore) {
                bestScore = score;
                bestIdx = i;
            }
        }
        return bestIdx;
    }

    function detectPlatformFromHeaders(headers) {
        const joined = headers.map(normalizeHeader).join(' | ');
        if (joined.includes('tiktok') || joined.includes('total settlement amount') || joined.includes('order/adjustment id')) {
            return 'tiktok';
        }
        if (joined.includes('shopee') || joined.includes('escrow') || joined.includes('released amount') || joined.includes('merchandise subtotal')) {
            return 'shopee';
        }
        return 'generic';
    }

    function autoMapColumns(headers) {
        const mapping = {};
        const normHeaders = headers.map(normalizeHeader);

        for (const field in HEADER_PATTERNS) {
            const patterns = HEADER_PATTERNS[field];
            if (SINGLE_MATCH_FIELDS.has(field)) {
                // Pick the single highest-priority pattern match (exact match first, then substring)
                let bestIdx = -1;
                for (const p of patterns) {
                    const exactIdx = normHeaders.findIndex(nh => nh === p);
                    if (exactIdx !== -1) { bestIdx = exactIdx; break; }
                    const subIdx = normHeaders.findIndex(nh => nh && nh.includes(p));
                    if (subIdx !== -1) { bestIdx = subIdx; break; }
                }
                mapping[field] = bestIdx !== -1 ? [bestIdx] : [];
            } else {
                const matches = [];
                normHeaders.forEach((nh, idx) => {
                    if (!nh) return;
                    if (patterns.some(p => nh.includes(p))) {
                        matches.push(idx);
                    }
                });
                mapping[field] = matches.length > 0 ? matches : [];
            }
        }
        return mapping;
    }

    /**
     * Parse raw ArrayBuffer (xlsx/xls/csv) with SheetJS completely client-side.
     */
    function parseWorkbookArrayBuffer(arrayBuffer, fileName) {
        if (typeof XLSX === 'undefined') {
            throw new Error('SheetJS library failed to load. Please check internet connection.');
        }

        const wb = XLSX.read(arrayBuffer, { type: 'array', raw: false });
        // Prefer sheets named Income / Settlement / Order Details if multi-sheet
        let targetSheetName = wb.SheetNames[0];
        for (const name of wb.SheetNames) {
            const lower = name.toLowerCase();
            if (lower.includes('income') || lower.includes('order') || lower.includes('settlement')) {
                targetSheetName = name;
                break;
            }
        }

        const sheet = wb.Sheets[targetSheetName];
        const rawRows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: false });

        if (!rawRows || rawRows.length < 2) {
            throw new Error('The uploaded file appears empty or has fewer than 2 rows.');
        }

        const headerRowIdx = detectHeaderRowIndex(rawRows);
        const headers = rawRows[headerRowIdx].map(h => String(h || '').trim());
        const dataRows = rawRows.slice(headerRowIdx + 1).filter(r => Array.isArray(r) && r.some(cell => String(cell || '').trim() !== ''));

        const platform = detectPlatformFromHeaders(headers);
        const columnMap = autoMapColumns(headers);

        return {
            fileName: fileName || 'uploaded_report.xlsx',
            sheetName: targetSheetName,
            platform,
            headers,
            columnMap,
            rawDataRows: dataRows
        };
    }

    /**
     * Normalize parsed rows into clean order objects using active column mapping + saved SKU COGS
     */
    function buildAnalytics(parsedFile, customMapping) {
        const map = customMapping || parsedFile.columnMap;
        const savedCogs = loadSkuCogs();
        const orders = [];

        function getFirstText(row, field, fallback) {
            const indices = map[field] || [];
            if (!indices.length) return fallback;
            const val = row[indices[0]];
            return val !== undefined && String(val).trim() !== '' ? String(val).trim() : fallback;
        }

        function sumAbsFields(row, field) {
            const indices = map[field] || [];
            let sum = 0;
            for (const idx of indices) {
                sum += Math.abs(parseNumeric(row[idx]));
            }
            return sum;
        }

        function getSignedFirst(row, field) {
            const indices = map[field] || [];
            if (!indices.length) return 0;
            return parseNumeric(row[indices[0]]);
        }

        // Handle Shopee "View By" dual rows (Order summary row + child SKU rows) so we never double-count
        const hasViewByCol = map.viewBy && map.viewBy.length > 0;
        let hasOrderViewRows = false;
        let hasSkuViewRows = false;
        const skuLookupByOrderId = {};
        if (hasViewByCol) {
            parsedFile.rawDataRows.forEach((row) => {
                const vb = getFirstText(row, 'viewBy', '').toLowerCase();
                const oid = getFirstText(row, 'orderId', '');
                if (vb === 'order') hasOrderViewRows = true;
                if (vb === 'sku' || vb === 'item') {
                    hasSkuViewRows = true;
                    const sName = getFirstText(row, 'sku', '');
                    if (oid && sName && !skuLookupByOrderId[oid]) {
                        skuLookupByOrderId[oid] = sName;
                    }
                }
            });
        }
        const dedupeShopeeDualRows = hasOrderViewRows && hasSkuViewRows;

        parsedFile.rawDataRows.forEach((row, i) => {
            const orderId = getFirstText(row, 'orderId', 'ORD-' + (1001 + i));
            // Skip summary/total footer rows
            if (/^(total|summary|grand total)/i.test(orderId)) return;

            if (dedupeShopeeDualRows) {
                const vb = getFirstText(row, 'viewBy', '').toLowerCase();
                if (vb === 'sku' || vb === 'item') return; // Child SKU row already captured into parent Order row
            }

            const dateStr = getFirstText(row, 'date', '2026-11');
            let sku = getFirstText(row, 'sku', '');
            if (!sku && skuLookupByOrderId[orderId]) {
                sku = skuLookupByOrderId[orderId];
            }
            if (!sku) sku = 'General Product';
            const qty = Math.max(1, Math.round(Math.abs(getSignedFirst(row, 'quantity')) || 1));

            let grossPrice = Math.abs(getSignedFirst(row, 'grossPrice'));
            const sellerDiscount = sumAbsFields(row, 'sellerDiscount');
            const refundAmount = Math.abs(getSignedFirst(row, 'refundAmount'));
            const commissionFee = sumAbsFields(row, 'commissionFee');
            const transactionFee = sumAbsFields(row, 'transactionFee');
            const serviceFee = sumAbsFields(row, 'serviceFee');

            const shippingCharged = sumAbsFields(row, 'shippingGap');
            const shippingBuyer = sumAbsFields(row, 'shippingPaidByBuyer');
            const shippingRebate = sumAbsFields(row, 'shippingRebate');
            const netShippingLeak = Math.max(0, shippingCharged - shippingBuyer - shippingRebate);

            let birWithholding = Math.abs(getSignedFirst(row, 'birWithholding'));
            let netPayout = getSignedFirst(row, 'netPayout');

            // If grossPrice column wasn't present, estimate from payout + fees
            if (grossPrice === 0 && netPayout !== 0) {
                grossPrice = Math.max(0, netPayout + commissionFee + transactionFee + serviceFee + birWithholding + sellerDiscount);
            }

            const netSales = Math.max(0, grossPrice - sellerDiscount - refundAmount);
            // If BIR withholding column is missing in export, estimate 0.5% for awareness (flagged)
            let birEstimated = false;
            if (birWithholding === 0 && netSales > 0 && (!map.birWithholding || map.birWithholding.length === 0)) {
                birWithholding = +(netSales * 0.005).toFixed(2);
                birEstimated = true;
            }

            const totalFees = commissionFee + transactionFee + serviceFee + netShippingLeak;
            if (netPayout === 0 && grossPrice > 0) {
                netPayout = netSales - totalFees - birWithholding;
            }

            const skuCogsEntry = savedCogs[sku] || null;
            const unitCogs = skuCogsEntry ? Number(skuCogsEntry.cogs) || 0 : 0;
            const unitPack = skuCogsEntry ? Number(skuCogsEntry.packaging) || 0 : 0;
            const totalCogs = (unitCogs + unitPack) * qty;

            const isReturned = refundAmount > 0 || netPayout < 0;
            const trueNetProfit = netPayout - totalCogs;
            const marginPct = netSales > 0 ? (trueNetProfit / netSales) * 100 : (trueNetProfit < 0 ? -100 : 0);

            orders.push({
                orderId,
                dateStr,
                sku,
                qty,
                grossPrice,
                sellerDiscount,
                refundAmount,
                netSales,
                commissionFee,
                transactionFee,
                serviceFee,
                netShippingLeak,
                totalFees,
                birWithholding,
                birEstimated,
                netPayout,
                unitCogs,
                unitPack,
                totalCogs,
                hasCogs: skuCogsEntry !== null && (unitCogs > 0 || unitPack > 0),
                isReturned,
                trueNetProfit,
                marginPct
            });
        });

        // Aggregate KPIs & SKU breakdown
        const summary = {
            orderCount: orders.length,
            returnedCount: 0,
            lossOrderCount: 0,
            grossSales: 0,
            sellerDiscounts: 0,
            refunds: 0,
            netSales: 0,
            commissionFees: 0,
            transactionFees: 0,
            serviceFees: 0,
            shippingLeaks: 0,
            totalPlatformFees: 0,
            totalBirWithholding: 0,
            birAnyEstimated: false,
            totalNetPayout: 0,
            totalCogs: 0,
            totalTrueProfit: 0,
            effectiveFeeRate: 0,
            netMarginPct: 0,
            cogsCoveragePct: 0
        };

        const skuMap = {};
        let cogsCoveredOrders = 0;

        for (const o of orders) {
            if (o.isReturned) summary.returnedCount++;
            if (o.trueNetProfit < 0) summary.lossOrderCount++;
            if (o.hasCogs) cogsCoveredOrders++;
            if (o.birEstimated) summary.birAnyEstimated = true;

            summary.grossSales += o.grossPrice;
            summary.sellerDiscounts += o.sellerDiscount;
            summary.refunds += o.refundAmount;
            summary.netSales += o.netSales;
            summary.commissionFees += o.commissionFee;
            summary.transactionFees += o.transactionFee;
            summary.serviceFees += o.serviceFee;
            summary.shippingLeaks += o.netShippingLeak;
            summary.totalPlatformFees += o.totalFees;
            summary.totalBirWithholding += o.birWithholding;
            summary.totalNetPayout += o.netPayout;
            summary.totalCogs += o.totalCogs;
            summary.totalTrueProfit += o.trueNetProfit;

            if (!skuMap[o.sku]) {
                skuMap[o.sku] = {
                    sku: o.sku,
                    orders: 0,
                    qty: 0,
                    grossSales: 0,
                    totalFees: 0,
                    netPayout: 0,
                    totalCogs: 0,
                    trueProfit: 0,
                    unitCogs: o.unitCogs,
                    unitPack: o.unitPack,
                    hasCogs: o.hasCogs
                };
            }
            const s = skuMap[o.sku];
            s.orders += 1;
            s.qty += o.qty;
            s.grossSales += o.grossPrice;
            s.totalFees += o.totalFees;
            s.netPayout += o.netPayout;
            s.totalCogs += o.totalCogs;
            s.trueProfit += o.trueNetProfit;
        }

        summary.effectiveFeeRate = summary.grossSales > 0
            ? ((summary.totalPlatformFees + summary.totalBirWithholding) / summary.grossSales) * 100
            : 0;
        summary.netMarginPct = summary.grossSales > 0
            ? (summary.totalTrueProfit / summary.grossSales) * 100
            : 0;
        summary.cogsCoveragePct = orders.length > 0 ? (cogsCoveredOrders / orders.length) * 100 : 0;

        const skuList = Object.values(skuMap).map(s => {
            s.marginPct = s.grossSales > 0 ? (s.trueProfit / s.grossSales) * 100 : 0;
            return s;
        }).sort((a, b) => a.trueProfit - b.trueProfit); // Loss-makers & lowest margin first!

        return {
            fileName: parsedFile.fileName,
            platform: parsedFile.platform,
            headers: parsedFile.headers,
            columnMap: map,
            orders,
            summary,
            skuList
        };
    }

    /**
     * Realistic 35-order Shopee PH Settlement Sample Dataset (with pre-seeded SKU COGS)
     * Includes healthy SKUs + hidden loss-makers (RTS reverse shipping + MDV + low pricing)
     */
    function createSampleShopeeDataset() {
        const headers = [
            'Order ID',
            'Payout Completed Date',
            'SKU Name',
            'Quantity',
            'Original Product Price',
            'Vouchers Sponsored by Seller',
            'Refund Amount',
            'Commission Fee',
            'Transaction Fee',
            'Service Fee (MDV / FSP / OPF)',
            'Reverse Shipping Fee',
            'BIR Withholding Tax (0.5%)',
            'Total Released Amount'
        ];

        const products = [
            { sku: 'GlowC Vitamin C Serum 30ml', price: 499, cogs: 165, pack: 12, commRate: 0.095, svcRate: 0.09 },
            { sku: 'Matte Insulated Tumbler 40oz', price: 650, cogs: 260, pack: 22, commRate: 0.09, svcRate: 0.085 },
            { sku: 'MagSafe Shockproof Case (iPhone)', price: 189, cogs: 115, pack: 10, commRate: 0.105, svcRate: 0.10 }, // Thin/Loss SKU with voucher!
            { sku: 'Organic Kojic Soap 3-Pack', price: 249, cogs: 92, pack: 8, commRate: 0.095, svcRate: 0.085 },
            { sku: 'Oversized Heavyweight Tee (Black)', price: 399, cogs: 175, pack: 12, commRate: 0.105, svcRate: 0.095 },
            { sku: 'Mini USB Rechargeable Desk Fan', price: 299, cogs: 190, pack: 15, commRate: 0.085, svcRate: 0.09 } // Near break-even / Loss on voucher!
        ];

        // Seed sample COGS into localStorage if empty so user instantly sees true profit & loss-makers
        const currentCogs = loadSkuCogs();
        let mutated = false;
        products.forEach(p => {
            if (!currentCogs[p.sku]) {
                currentCogs[p.sku] = { cogs: p.cogs, packaging: p.pack };
                mutated = true;
            }
        });
        if (mutated) saveSkuCogs(currentCogs);

        const rawDataRows = [];
        for (let i = 0; i < 35; i++) {
            const p = products[i % products.length];
            const qty = (i % 7 === 0) ? 2 : 1;
            const gross = p.price * qty;
            const voucher = (i % 4 === 0) ? 30 : ((i % 5 === 0) ? 20 : 0);
            const isRts = (i === 6 || i === 18 || i === 29);

            const orderId = '2611' + String(10428190 + i * 3719);
            const day = String(1 + (i % 28)).padStart(2, '0');
            const dateStr = '2026-11-' + day;

            if (isRts) {
                const reverseShip = 65;
                rawDataRows.push([
                    orderId, dateStr, p.sku, String(qty),
                    String(gross), '0', String(gross),
                    '0', '0', '0', String(reverseShip), '0', String(-reverseShip)
                ]);
            } else {
                const netSale = gross - voucher;
                const comm = +(netSale * p.commRate).toFixed(2);
                const tx = +((netSale + 45) * 0.0224).toFixed(2);
                const svc = +(netSale * p.svcRate + 5).toFixed(2); // includes ₱5 OPF
                const bir = +(netSale * 0.005).toFixed(2);
                const released = +(netSale - comm - tx - svc - bir).toFixed(2);
                rawDataRows.push([
                    orderId, dateStr, p.sku, String(qty),
                    String(gross), String(voucher), '0',
                    String(-comm), String(-tx), String(-svc), '0', String(-bir), String(released)
                ]);
            }
        }

        return {
            fileName: 'Sample_ShopeePH_Order_Income_Nov2026.xlsx (Demo)',
            sheetName: 'Income',
            platform: 'shopee',
            headers,
            columnMap: autoMapColumns(headers),
            rawDataRows
        };
    }

    function loadSkuCogs() {
        try {
            const raw = localStorage.getItem(STORAGE_COGS_KEY);
            return raw ? JSON.parse(raw) : {};
        } catch (e) {
            return {};
        }
    }

    function saveSkuCogs(map) {
        try {
            localStorage.setItem(STORAGE_COGS_KEY, JSON.stringify(map || {}));
        } catch (e) {}
    }

    function isProUnlocked() {
        try {
            const key = localStorage.getItem(STORAGE_PRO_KEY) || '';
            return key === 'MARGINPH2026' || key.startsWith('MPH-PRO-');
        } catch (e) {
            return false;
        }
    }

    function activateLicenseKey(inputKey) {
        const clean = String(inputKey || '').trim().toUpperCase();
        if (clean === 'MARGINPH2026' || /^MPH-PRO-[A-Z0-9]{6,}$/.test(clean)) {
            localStorage.setItem(STORAGE_PRO_KEY, clean);
            return true;
        }
        return false;
    }

    function deactivateLicenseKey() {
        localStorage.removeItem(STORAGE_PRO_KEY);
    }

    ns.parseWorkbookArrayBuffer = parseWorkbookArrayBuffer;
    ns.buildAnalytics = buildAnalytics;
    ns.createSampleShopeeDataset = createSampleShopeeDataset;
    ns.loadSkuCogs = loadSkuCogs;
    ns.saveSkuCogs = saveSkuCogs;
    ns.isProUnlocked = isProUnlocked;
    ns.activateLicenseKey = activateLicenseKey;
    ns.deactivateLicenseKey = deactivateLicenseKey;
})(window.MarginPH);
