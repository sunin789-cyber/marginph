/**
 * MarginPH — 2026 Philippine E-Commerce Fee & BIR Tax Engine
 * Covers Shopee PH, TikTok Shop PH, and BIR RR No. 16-2023 / TRAIN Law (2023–2026)
 * 100% client-side, deterministic calculations.
 */

window.MarginPH = window.MarginPH || {};

(function (ns) {
    'use strict';

    const PLATFORM_PRESETS = {
        shopee: {
            name: 'Shopee Philippines',
            shortName: 'Shopee PH',
            sellerTypes: {
                marketplace: {
                    label: 'Marketplace (Regular / Preferred)',
                    defaultCommission: 9.0,
                    defaultShippingProg: 5.0,
                    defaultOpf: 5.0,
                    defaultGrowth: 1.5
                },
                mall: {
                    label: 'Shopee Mall',
                    defaultCommission: 10.5,
                    defaultShippingProg: 5.6,
                    defaultOpf: 5.0,
                    defaultGrowth: 1.5
                }
            },
            categories: [
                { id: 'fashion', label: 'Fashion, Apparel & Accessories', mp: 10.5, mall: 11.08 },
                { id: 'beauty', label: 'Beauty, Skincare & Personal Care', mp: 9.5, mall: 10.5 },
                { id: 'home', label: 'Home, Living & Kitchen', mp: 9.0, mall: 9.8 },
                { id: 'fmcg', label: 'Groceries, Health & Pets', mp: 8.5, mall: 9.2 },
                { id: 'electronics', label: 'Electronics, Mobile & Gadgets', mp: 8.5, mall: 6.12 },
                { id: 'custom', label: 'Custom Rate (Edit Manually)', mp: 9.0, mall: 9.0 }
            ],
            transactionFeeRate: 2.24,
            mdvRate: 4.0,
            mdvCap: 200,
            liveXtraRate: 3.36,
            liveXtraCap: 100,
            ccbRate: 3.36,
            ccbCap: 100,
            spayLaterRate: 3.0,
            birCwtRate: 0.5
        },
        tiktok: {
            name: 'TikTok Shop Philippines',
            shortName: 'TikTok Shop PH',
            sellerTypes: {
                marketplace: {
                    label: 'TikTok Marketplace Seller',
                    defaultCommission: 6.8,
                    defaultShippingProg: 5.5,
                    defaultOpf: 5.0,
                    defaultGrowth: 1.5
                },
                mall: {
                    label: 'TikTok Shop Mall',
                    defaultCommission: 9.5,
                    defaultShippingProg: 5.0,
                    defaultOpf: 5.0,
                    defaultGrowth: 1.5
                }
            },
            categories: [
                { id: 'beauty', label: 'Beauty & Personal Care', mp: 6.8, mall: 10.5 },
                { id: 'fashion', label: 'Womenswear, Menswear & Bags', mp: 9.0, mall: 11.0 },
                { id: 'home', label: 'Home Supplies & Appliances', mp: 7.5, mall: 9.0 },
                { id: 'food', label: 'Food, Beverages & Supplements', mp: 7.0, mall: 8.5 },
                { id: 'electronics', label: 'Phones & Electronics', mp: 5.0, mall: 6.5 },
                { id: 'custom', label: 'Custom Rate (Edit Manually)', mp: 6.8, mall: 9.0 }
            ],
            transactionFeeRate: 2.24,
            sfpRate: 5.5,
            sfpCap: 100,
            sfpPlusRate: 1.12,
            sfpPlusCap: 200,
            mdvRate: 4.0,
            mdvCap: 999999,
            liveXtraRate: 0,
            liveXtraCap: 100,
            ccbRate: 0,
            ccbCap: 100,
            spayLaterRate: 0,
            birCwtRate: 0.5
        }
    };

    /**
     * Compute single-order fees, payout, and true net profit.
     */
    function calculateUnitProfit(params) {
        const platform = params.platform === 'tiktok' ? 'tiktok' : 'shopee';
        const preset = PLATFORM_PRESETS[platform];

        const sellingPrice = Math.max(0, Number(params.sellingPrice) || 0);
        const sellerVoucher = Math.max(0, Number(params.sellerVoucher) || 0);
        const buyerShipping = Math.max(0, Number(params.buyerShipping) || 0);
        const cogs = Math.max(0, Number(params.cogs) || 0);
        const packaging = Math.max(0, Number(params.packaging) || 0);

        const commissionRate = Math.max(0, Number(params.commissionRate) || 0);
        const txRate = Math.max(0, Number(params.txRate) || 0);
        const shippingProgRate = Math.max(0, Number(params.shippingProgRate) || 0);
        const opfFlat = Math.max(0, Number(params.opfFlat) || 0);
        const growthRate = Math.max(0, Number(params.growthRate) || 0);

        const enableMdv = Boolean(params.enableMdv);
        const mdvRate = Math.max(0, Number(params.mdvRate) || 0);
        const enableSfpPlus = Boolean(params.enableSfpPlus);
        const enableLiveXtra = Boolean(params.enableLiveXtra);
        const liveXtraRate = Math.max(0, Number(params.liveXtraRate) || 0);
        const enableSpayLater = Boolean(params.enableSpayLater);
        const spayLaterRate = Math.max(0, Number(params.spayLaterRate) || 0);
        const enableBirCwt = Boolean(params.enableBirCwt);

        const acosRate = Math.max(0, Number(params.acosRate) || 0);
        const rtsRate = Math.max(0, Number(params.rtsRate) || 0);

        const netPrice = Math.max(0, sellingPrice - sellerVoucher);

        const commissionFee = netPrice * (commissionRate / 100);
        const transactionFee = (netPrice + buyerShipping) * (txRate / 100);

        let shippingProgFee;
        if (platform === 'tiktok') {
            const effShipRate = shippingProgRate + (enableSfpPlus ? preset.sfpPlusRate : 0);
            const effCap = enableSfpPlus ? preset.sfpPlusCap : preset.sfpCap;
            shippingProgFee = Math.min(effCap, netPrice * (effShipRate / 100));
        } else {
            shippingProgFee = netPrice * (shippingProgRate / 100);
        }

        const orderProcessingFee = netPrice > 0 ? opfFlat : 0;
        const growthFee = netPrice * (growthRate / 100);

        const mdvFee = enableMdv ? Math.min(preset.mdvCap, netPrice * (mdvRate / 100)) : 0;
        const liveXtraFee = enableLiveXtra ? Math.min(preset.liveXtraCap, netPrice * (liveXtraRate / 100)) : 0;
        const spayLaterFee = enableSpayLater ? netPrice * (spayLaterRate / 100) : 0;

        const totalPlatformFees =
            commissionFee +
            transactionFee +
            shippingProgFee +
            orderProcessingFee +
            growthFee +
            mdvFee +
            liveXtraFee +
            spayLaterFee;

        // BIR RR No. 16-2023: 1% on half of gross remittance = 0.5% effective CWT (Tax Credit, NOT an expense)
        const birWithholdingTax = enableBirCwt ? netPrice * 0.005 : 0;

        const netBankPayout = netPrice - totalPlatformFees - birWithholdingTax;
        const adSpend = netPrice * (acosRate / 100);
        const rtsBuffer = netPrice * (rtsRate / 100);

        const totalSellerCosts = cogs + packaging + adSpend + rtsBuffer;
        const cashProfitAfterCwt = netBankPayout - totalSellerCosts;
        const economicProfitBeforeTax = cashProfitAfterCwt + birWithholdingTax;

        const netMarginPct = netPrice > 0 ? (cashProfitAfterCwt / netPrice) * 100 : 0;
        const roiPct = (cogs + packaging) > 0 ? (cashProfitAfterCwt / (cogs + packaging)) * 100 : 0;
        const totalFeePct = netPrice > 0 ? ((totalPlatformFees + birWithholdingTax) / netPrice) * 100 : 0;
        const breakEvenRoas = economicProfitBeforeTax + adSpend > 0
            ? netPrice / Math.max(0.01, (netPrice - totalPlatformFees - cogs - packaging - rtsBuffer))
            : Infinity;

        return {
            platform,
            sellingPrice,
            sellerVoucher,
            netPrice,
            commissionFee,
            transactionFee,
            shippingProgFee,
            orderProcessingFee,
            growthFee,
            mdvFee,
            liveXtraFee,
            spayLaterFee,
            totalPlatformFees,
            birWithholdingTax,
            netBankPayout,
            cogs,
            packaging,
            adSpend,
            rtsBuffer,
            totalSellerCosts,
            cashProfitAfterCwt,
            economicProfitBeforeTax,
            netMarginPct,
            roiPct,
            totalFeePct,
            breakEvenRoas
        };
    }

    /**
     * Reverse Pricing Solver: Find exact Selling Price to hit target net margin %
     * Uses binary search so capped fees (MDV ₱200, Live Xtra ₱100) and flat OPF ₱5 are exact.
     */
    function solveRecommendedPrice(params, targetMarginPct) {
        const target = Math.min(85, Math.max(0, Number(targetMarginPct) || 0));
        const baseCost = (Number(params.cogs) || 0) + (Number(params.packaging) || 0);
        if (baseCost <= 0) return { feasible: false, price: 0, reason: 'Enter COGS or packaging cost first.' };

        let low = baseCost;
        let high = Math.max(baseCost * 25, 10000);

        // Verify upper bound can achieve target margin
        const checkHigh = calculateUnitProfit(Object.assign({}, params, { sellingPrice: high }));
        if (checkHigh.netMarginPct < target) {
            return {
                feasible: false,
                price: 0,
                reason: 'Combined fee + ad % is too high to reach a ' + target.toFixed(0) + '% net margin.'
            };
        }

        for (let i = 0; i < 48; i++) {
            const mid = (low + high) / 2;
            const res = calculateUnitProfit(Object.assign({}, params, { sellingPrice: mid }));
            if (res.netMarginPct >= target) {
                high = mid;
            } else {
                low = mid;
            }
        }

        const recommended = Math.ceil(high);
        const resultAtRec = calculateUnitProfit(Object.assign({}, params, { sellingPrice: recommended }));
        return {
            feasible: true,
            price: recommended,
            result: resultAtRec
        };
    }

    /**
     * Philippine TRAIN Law Permanent Income Tax Table (2023–2026+)
     */
    function computeGraduatedIncomeTax(taxableIncome) {
        const inc = Math.max(0, Number(taxableIncome) || 0);
        if (inc <= 250000) return 0;
        if (inc <= 400000) return (inc - 250000) * 0.15;
        if (inc <= 800000) return 22500 + (inc - 400000) * 0.20;
        if (inc <= 2000000) return 102500 + (inc - 800000) * 0.25;
        if (inc <= 8000000) return 402500 + (inc - 2000000) * 0.30;
        return 2202500 + (inc - 8000000) * 0.35;
    }

    /**
     * Compare BIR Tax Regimes for Non-VAT Philippine Online Sellers:
     * 1) 8% Flat Income Tax on Gross Sales (> ₱250k exempt)
     * 2) Graduated Income Tax + 40% OSD + 3% Percentage Tax (2551Q)
     * 3) Graduated Income Tax + Itemized Deductions (COGS + Fees + Ads) + 3% Percentage Tax
     */
    function compareBirTaxOptions(input) {
        const grossSales = Math.max(0, Number(input.annualGrossSales) || 0);
        const totalCogsAndExpenses = Math.max(0, Number(input.annualExpenses) || 0);
        const totalForm2307 = Math.max(0, Number(input.totalForm2307) || 0);
        const isPurelySelfEmployed = input.isPurelySelfEmployed !== false;
        const annualCompensation = isPurelySelfEmployed ? 0 : Math.max(0, Number(input.annualCompensation) || 0);
        const exemption250k = isPurelySelfEmployed ? 250000 : 0;

        // Per BIR RR 8-2018: Mixed-income earners under Graduated rates MUST stack net business income
        // on top of taxable compensation income in a single TRAIN Law graduated table.
        const baseCompTax = computeGraduatedIncomeTax(annualCompensation);

        const eligibleFor8Pct = grossSales <= 3000000;
        const sworndeclExempt = grossSales <= 500000;

        // Option 1: 8% Flat Income Tax (in lieu of 3% percentage tax)
        const taxable8 = Math.max(0, grossSales - exemption250k);
        const tax8Total = eligibleFor8Pct ? taxable8 * 0.08 : null;
        const tax8NetPayable = eligibleFor8Pct ? Math.max(0, tax8Total - totalForm2307) : null;

        // Option 2: Graduated + 40% OSD + 3% Percentage Tax (Form 2551Q)
        // Note: BIR Form 2307 (CWT) offsets Income Tax ONLY — cannot offset Form 2551Q 3% Percentage Tax!
        const osdDeduction = grossSales * 0.40;
        const taxableOsd = Math.max(0, grossSales - osdDeduction);
        const incomeTaxOsd = isPurelySelfEmployed
            ? computeGraduatedIncomeTax(taxableOsd)
            : Math.max(0, computeGraduatedIncomeTax(annualCompensation + taxableOsd) - baseCompTax);
        const pctTaxOsd = grossSales <= 3000000 ? grossSales * 0.03 : 0;
        const totalOsd = incomeTaxOsd + pctTaxOsd;
        const netPayableOsd = Math.max(0, incomeTaxOsd - totalForm2307) + pctTaxOsd;

        // Option 3: Graduated + Itemized Deductions + 3% Percentage Tax (Form 2551Q)
        const taxableItemized = Math.max(0, grossSales - totalCogsAndExpenses);
        const incomeTaxItemized = isPurelySelfEmployed
            ? computeGraduatedIncomeTax(taxableItemized)
            : Math.max(0, computeGraduatedIncomeTax(annualCompensation + taxableItemized) - baseCompTax);
        const pctTaxItemized = grossSales <= 3000000 ? grossSales * 0.03 : 0;
        const totalItemized = incomeTaxItemized + pctTaxItemized;
        const netPayableItemized = Math.max(0, incomeTaxItemized - totalForm2307) + pctTaxItemized;

        // Determine cheapest legal option
        const candidates = [
            { id: 'osd', label: 'Graduated + 40% OSD', total: totalOsd, netPayable: netPayableOsd },
            { id: 'itemized', label: 'Graduated + Itemized Deductions', total: totalItemized, netPayable: netPayableItemized }
        ];
        if (eligibleFor8Pct) {
            candidates.unshift({ id: 'flat8', label: '8% Flat Income Tax', total: tax8Total, netPayable: tax8NetPayable });
        }
        candidates.sort((a, b) => a.total - b.total);

        const best = candidates[0];
        const worst = candidates[candidates.length - 1];

        return {
            grossSales,
            totalCogsAndExpenses,
            totalForm2307,
            isPurelySelfEmployed,
            annualCompensation,
            eligibleFor8Pct,
            sworndeclExempt,
            swornPctUsed: Math.min(100, (grossSales / 500000) * 100),
            vatThresholdPct: Math.min(100, (grossSales / 3000000) * 100),
            flat8: {
                eligible: eligibleFor8Pct,
                taxable: taxable8,
                incomeTax: tax8Total,
                percentageTax: 0,
                totalTax: tax8Total,
                netPayable: tax8NetPayable
            },
            osd: {
                deduction: osdDeduction,
                taxable: taxableOsd,
                incomeTax: incomeTaxOsd,
                percentageTax: pctTaxOsd,
                totalTax: totalOsd,
                netPayable: netPayableOsd
            },
            itemized: {
                deduction: totalCogsAndExpenses,
                taxable: taxableItemized,
                incomeTax: incomeTaxItemized,
                percentageTax: pctTaxItemized,
                totalTax: totalItemized,
                netPayable: netPayableItemized
            },
            bestOption: best,
            maxSavings: Math.max(0, worst.total - best.total)
        };
    }

    function formatPHP(val, showSign) {
        const num = Number(val) || 0;
        const absStr = Math.abs(num).toLocaleString('en-PH', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
        if (num < 0) return '-₱' + absStr;
        if (showSign && num > 0) return '+₱' + absStr;
        return '₱' + absStr;
    }

    ns.PLATFORM_PRESETS = PLATFORM_PRESETS;
    ns.calculateUnitProfit = calculateUnitProfit;
    ns.solveRecommendedPrice = solveRecommendedPrice;
    ns.compareBirTaxOptions = compareBirTaxOptions;
    ns.formatPHP = formatPHP;
})(window.MarginPH);
