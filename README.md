# MarginPH — 2026 Philippine E-Commerce Profit, Excel Analyzer & BIR 2307 Helper

🌐 **Live Web App (Free, 100% Browser-Local):** https://marginph.pages.dev/

- 📊 [Shopee PH & TikTok Shop Settlement Excel Analyzer Guide](https://marginph.pages.dev/shopee-excel-analyzer)
- 🧾 [Philippine BIR Form 2307 & 8% vs. Graduated Tax Calculator Guide](https://marginph.pages.dev/bir-2307-calculator-ph)

100% client-side, zero-server-cost web application built for **Shopee Philippines** and **TikTok Shop Philippines** sellers.

## Key Features
1. **2026 PH Fee & Reverse Pricing Calculator**:
   - Up-to-date Shopee PH & TikTok Shop PH fee presets (Commission 6.12%–11.08%, Transaction Fee 2.24%, Shipping/FSP 4.48%–5.60% + ₱5 OPF, Seller Growth 1.0%–1.5%, MDV 4% cap ₱200, Live Xtra 3.36% cap ₱100, SPayLater +3%, BIR 0.5% Withholding Tax RR 16-2023).
   - Binary-search Reverse Pricing Solver ("I want 30% net margin ➔ Set price to ₱XXX").
2. **100% Browser-Local Settlement Excel/CSV Analyzer**:
   - Powered by SheetJS in the browser — zero bytes uploaded to any server.
   - Fixes Shopee's `1.23E+14` Excel Order ID truncation bug.
   - Detects hidden loss-making SKUs, RTS reverse shipping losses, and lets sellers save unit COGS/packaging locally (`localStorage`).
   - Built-in 35-order realistic Shopee PH Demo dataset for instant evaluation.
3. **BIR RR No. 16-2023 Form 2307 & Tax Regime Simulator**:
   - Compares **8% Flat Income Tax** vs **Graduated + 40% OSD** vs **Graduated + Itemized Deductions** (Philippine TRAIN Law brackets + 3% Percentage Tax 2551Q).
   - Tracks the **₱500,000 Sworn Declaration Exemption** and **₱3,000,000 Non-VAT limit**.
   - Printable PDF summary report (`@media print`).

## Zero-Cost Deployment Options
- **Option A (Free Forever — Cloudflare Pages / GitHub Pages / Netlify)**:
  1. Push `c:\project\MarginPH` to a GitHub repo.
  2. Connect to Cloudflare Pages (Framework preset: `None`, Build output: `/`).
  3. Live instantly over HTTPS with global CDN at **\$0/month**.
- **Option B (Existing AWS Lightsail)**:
  - Upload to a folder/subdomain on your existing Lightsail Nginx server at **\$0 extra cost**.

## Payment & License Key Issuance
- Customers can upgrade to Pro via Maya InstaPay / QR Ph inside the Pro Modal and send receipt confirmation to `mdeveloper@kakao.com`.
