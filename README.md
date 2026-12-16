# CampusBite — Smart College Canteen Ordering System (Demo MVP)

An interactive, zero-dependency frontend prototype built for college canteen ordering, kitchen queue management, and live token display. Works completely offline—simply open `index.html` in any modern browser or serve locally.

## Key Features

### 1. Student App (`Student App` tab)
- **Live Canteen Status & Wait Estimate**: Dynamically calculates estimated wait time from active kitchen orders.
- **Interactive Menu**: Search by item name/description, filter by category (`Breakfast & Snacks`, `South Indian`, `Meals & Combos`, `Beverages`, `Desserts`), and toggle **Pure Veg Only**.
- **Tray & Cooking Notes**: Add/remove items, adjust quantities, add custom instructions (e.g., *"Less spicy"*), and view live prep-time estimate.
- **Simulated Payments & Pickup Slots**:
  - **Campus Wallet** (starts at ₹500.00, supports instant 1-click `+ Top Up`)
  - **UPI Instant Pay** (simulated verification flow)
  - **Pay at Counter** (cash/desk settlement)
  - Break-time pre-ordering (`ASAP`, `10:30 AM Break`, `01:00 PM Lunch`, `03:45 PM Snacks`)
- **Digital Token & QR Receipt**: Generates a unique token (e.g. `#A105`), an offline scannable SVG QR code (`CAMPUSBITE|<TOKEN>|<ROLL>|<PAID/DUE>`), and a live 4-step order tracker (`Placed → Cooking → Ready → Picked Up`).

### 2. Kitchen & Staff Dashboard (`Kitchen Staff` tab)
- **Live KPI Strip**: Pending Queue, Preparing Now, Ready for Pickup, Completed Today, and Today's Revenue.
- **3-Column Order Kanban**: Move orders smoothly from `Incoming / Pending` → `Preparing in Kitchen` → `Ready for Pickup` → `Collected`.
- **QR / Token Verification**: Enter a token (`A101`) or full QR payload (`CAMPUSBITE|A101|21EC018|PAID`) to verify payment status and confirm pickup.
- **Live Menu Stock Control**: Mark any dish `In Stock` or `Sold Out`—updates the Student App immediately.
- **Demo Helper**: `+ Simulate Student Order` button adds realistic incoming orders during a presentation.

### 3. Live Token Display Board (`Token Display` tab)
- High-contrast dark TV/kiosk layout showing **NOW PREPARING** vs **READY FOR PICKUP — COLLECT NOW** tokens with counter numbers and a live status ticker.

### Cross-Tab Real-Time Sync
Uses `localStorage` and `BroadcastChannel` so you can open two browser windows side by side (e.g., **Student App** on one screen and **Kitchen Staff** or **Token Display** on another) and watch orders update live!

## Project Structure

```text
smart-canteen-ordering/
├── index.html       # Semantic UI shell (Student, Kitchen, Token Board, Modals)
├── css/
│   └── styles.css   # Responsive light theme + dark TV kiosk mode
├── js/
│   ├── qr.js        # Pure JS QR code SVG generator (ECC-L, Version 1–4)
│   ├── data.js      # Menu catalog, seeded orders, localStorage & BroadcastChannel sync
│   └── app.js       # Main application controller & event bindings
└── README.md
```

## How to Run

### Option 1: Direct Open (Fastest)
Double-click `index.html` to open it directly in Chrome, Edge, or Firefox.

### Option 2: Local HTTP Server (Recommended for Multi-Tab Sync)
From this folder, run any static server, for example:
```powershell
python -m http.server 8080
```
Then open `http://localhost:8080` in two browser tabs to demo Student Ordering and Kitchen/Token Display side by side!

## 60-Second College Demo Script
1. **Student Flow**: Browse the menu, add *Masala Dosa* + *Classic Cold Coffee*, open **Proceed to Pay**, pay via **Campus Wallet** (or **UPI**), and show the generated **QR Token** modal.
2. **Kitchen Flow**: Switch to **Kitchen Staff**, point out the new order in `Incoming / Pending`, click **Accept & Cook →**, then **Mark Ready ✓**.
3. **Token Board**: Switch to **Token Display** to show the token highlighted in green under **READY FOR PICKUP**.
4. **Stock Control**: Back in **Kitchen Staff → Menu Stock Control**, toggle an item to **Sold Out** and verify it shows `SOLD OUT` in the **Student App**.
Canteen Operating Hours: 8:00 AM - 6:00 PM
Canteen Operating Hours: Mon-Sat, 8:00 AM - 6:00 PM
