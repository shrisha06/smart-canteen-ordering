/* =========================================================
   CampusBite — Main Application Controller
   ========================================================= */
(function () {
  "use strict";

  let currentUser = CampusData.getSession();
  let loginRole = "student";
  let state = CampusData.loadState();
  let cart = {}; // { menuId: qty }
  let activeCategory = "All";
  let searchQuery = "";
  let vegOnly = false;
  let activeView = "student";
  let activeKitchenTab = "queue";
  let selectedSlot = "ASAP (Now)";
  let openReceiptOrderId = null;

  // Helpers
  const $ = (id) => document.getElementById(id);
  const formatINR = (amt) => `₹${Number(amt).toFixed(2).replace(/\.00$/, "")}`;
  const formatINRFull = (amt) => `₹${Number(amt).toFixed(2)}`;

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(msg, type = "info") {
    const container = $("toast-container");
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 3200);
  }

  function timeAgo(ts) {
    const mins = Math.max(0, Math.floor((Date.now() - ts) / 60000));
    if (mins === 0) return "Just now";
    if (mins === 1) return "1 min ago";
    return `${mins} mins ago`;
  }

  function openModal(id) {
    $(id).classList.remove("hidden");
  }

  function closeModal(id) {
    $(id).classList.add("hidden");
    if (id === "modal-receipt") openReceiptOrderId = null;
  }

  function persistAndRender() {
    CampusData.saveState(state, true);
    renderAll();
  }

  // =========================================================
  // AUTHENTICATION & ROLE-BASED ACCESS
  // =========================================================
  function getMyOrders() {
    if (!currentUser) return [];
    return state.orders.filter(
      (o) => o.rollNo && o.rollNo.toUpperCase() === currentUser.rollNo.toUpperCase()
    );
  }

  function applyAuthUI() {
    const authScreen = $("auth-screen");
    const appShell = $("app-shell");

    if (!currentUser) {
      authScreen.classList.remove("hidden");
      appShell.classList.add("hidden");
      return;
    }

    authScreen.classList.add("hidden");
    appShell.classList.remove("hidden");

    const isStaff = currentUser.role === "kitchen";
    $("header-user-name").textContent = isStaff
      ? `${currentUser.name} (Staff)`
      : `${currentUser.name} (${currentUser.rollNo})`;
    $("student-profile-label").textContent = `${currentUser.name} • ${currentUser.dept} (${currentUser.rollNo})`;

    $("nav-student").classList.toggle("hidden", isStaff);
    $("header-wallet-pill").classList.toggle("hidden", isStaff);
    $("nav-kitchen").classList.toggle("hidden", !isStaff);

    if (isStaff && activeView === "student") {
      switchView("kitchen");
    } else if (!isStaff && activeView === "kitchen") {
      switchView("student");
    } else {
      renderAll();
    }
  }

  function switchAuthTab(tab) {
    const isLogin = tab === "login";
    $("tab-login").classList.toggle("active", isLogin);
    $("tab-register").classList.toggle("active", !isLogin);
    $("login-form").classList.toggle("hidden", !isLogin);
    $("register-form").classList.toggle("hidden", isLogin);
    $("login-error").classList.add("hidden");
    $("register-error").classList.add("hidden");
  }

  function setLoginRole(role) {
    loginRole = role;
    $("login-role-student").classList.toggle("active", role === "student");
    $("login-role-kitchen").classList.toggle("active", role === "kitchen");
    $("login-id-label").textContent =
      role === "kitchen" ? "Staff ID or Email" : "Roll No or Campus Email";
    $("login-id").placeholder =
      role === "kitchen" ? "e.g. staff01 or kitchen@campus.edu" : "e.g. 21CS045 or aarav@campus.edu";
    $("login-error").classList.add("hidden");
  }

  // =========================================================
  // VIEW & TAB SWITCHING
  // =========================================================
  function switchView(view) {
    activeView = view;
    document.querySelectorAll(".view-section").forEach((el) => el.classList.remove("active"));
    $(`view-${view}`).classList.add("active");

    document.querySelectorAll(".role-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === view);
    });
    renderAll();
  }

  function switchKitchenTab(tab) {
    activeKitchenTab = tab;
    document.querySelectorAll(".subtab").forEach((b) => {
      b.classList.toggle("active", b.dataset.ktab === tab);
    });
    document.querySelectorAll(".kitchen-panel").forEach((p) => p.classList.remove("active"));
    $(`kitchen-panel-${tab}`).classList.add("active");
  }

  // =========================================================
  // STUDENT VIEW RENDERING
  // =========================================================
  function renderHeader() {
    $("header-wallet-balance").textContent = formatINRFull(state.walletBalance);
    $("topup-current-balance").textContent = formatINRFull(state.walletBalance);
    $("checkout-wallet-note").textContent = `Available: ${formatINRFull(state.walletBalance)}`;

    const pendingCount = state.orders.filter(
      (o) => o.status === "PENDING" || o.status === "PREPARING"
    ).length;
    const badge = $("kitchen-pending-badge");
    badge.textContent = pendingCount;
    badge.classList.toggle("hidden", pendingCount === 0);
  }

  function renderStudentHero() {
    const activeKitchen = state.orders.filter(
      (o) => o.status === "PENDING" || o.status === "PREPARING"
    );
    const estWait = Math.max(3, activeKitchen.length * 3 + 2);
    $("hero-est-wait").textContent = `~${estWait} mins`;
    $("hero-queue-count").textContent = `${activeKitchen.length} order${activeKitchen.length === 1 ? "" : "s"}`;

    const myOrders = getMyOrders();
    $("my-orders-count").textContent = myOrders.length;

    const latestActive = myOrders.find((o) => o.status !== "COMPLETED");
    const banner = $("student-active-banner");
    if (!latestActive) {
      banner.classList.add("hidden");
      return;
    }

    banner.classList.remove("hidden");
    banner.classList.toggle("ready", latestActive.status === "READY");

    const statusCopy = {
      PENDING: "🟡 Order sent to kitchen — waiting for chef acceptance",
      PREPARING: "🔵 Kitchen is preparing your food now!",
      READY: `🟢 READY FOR PICKUP! Head to Counter #${latestActive.counter} with your QR token.`,
    };

    banner.innerHTML = `
      <div>
        <div style="font-weight:800;font-size:1.02rem;">
          Token <span style="color:var(--primary)">#${escapeHtml(latestActive.token)}</span> • ${escapeHtml(latestActive.pickupSlot)}
        </div>
        <div style="font-size:0.9rem;margin-top:0.2rem;">${statusCopy[latestActive.status]}</div>
      </div>
      <button class="btn-primary btn-sm" data-open-receipt="${latestActive.id}">
        🎫 View QR Token
      </button>
    `;
  }

  function renderCategories() {
    const categories = ["All", ...new Set(state.menu.map((m) => m.category))];
    $("category-pills").innerHTML = categories
      .map(
        (cat) => `
      <button class="cat-pill ${activeCategory === cat ? "active" : ""}" data-cat="${escapeHtml(cat)}">
        ${escapeHtml(cat)}
      </button>`
      )
      .join("");
  }

  function renderMenu() {
    const q = searchQuery.trim().toLowerCase();
    const filtered = state.menu.filter((item) => {
      if (activeCategory !== "All" && item.category !== activeCategory) return false;
      if (vegOnly && !item.veg) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.desc.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    const grid = $("menu-grid");
    if (filtered.length === 0) {
      grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:2.5rem;color:var(--text-muted);">
        No canteen items match your search. Try clearing filters.
      </div>`;
      return;
    }

    grid.innerHTML = filtered
      .map((item) => {
        const qty = cart[item.id] || 0;
        const disabled = !item.available;

        let actionHtml = "";
        if (disabled) {
          actionHtml = `<button class="btn-ghost btn-sm" disabled>Unavailable</button>`;
        } else if (qty > 0) {
          actionHtml = `
            <div class="qty-stepper">
              <button data-dec="${item.id}" aria-label="Decrease quantity">−</button>
              <span>${qty}</span>
              <button data-inc="${item.id}" aria-label="Increase quantity">+</button>
            </div>`;
        } else {
          actionHtml = `<button class="btn-primary btn-sm" data-inc="${item.id}">+ Add</button>`;
        }

        return `
        <article class="menu-card ${disabled ? "sold-out" : ""}">
          <div class="menu-thumb" style="background:${item.bg}">
            <span class="veg-mark ${item.veg ? "" : "nonveg"}" title="${item.veg ? "Veg" : "Non-Veg"}"></span>
            ${item.tag ? `<span class="item-tag">${escapeHtml(item.tag)}</span>` : ""}
            <span>${item.emoji}</span>
            ${disabled ? `<div class="soldout-overlay">SOLD OUT</div>` : ""}
          </div>
          <div class="menu-body">
            <h3 class="menu-title">${escapeHtml(item.name)}</h3>
            <p class="menu-desc">${escapeHtml(item.desc)}</p>
            <div class="menu-meta">⏱️ ~${item.prepTime} min • ${escapeHtml(item.category)}</div>
            <div class="menu-footer">
              <span class="menu-price">${formatINR(item.price)}</span>
              ${actionHtml}
            </div>
          </div>
        </article>`;
      })
      .join("");
  }

  function getCartDetails() {
    const entries = Object.entries(cart)
      .map(([id, qty]) => {
        const item = state.menu.find((m) => m.id === id);
        if (!item || !item.available || qty <= 0) return null;
        return { ...item, qty };
      })
      .filter(Boolean);

    const total = entries.reduce((sum, i) => sum + i.price * i.qty, 0);
    const count = entries.reduce((sum, i) => sum + i.qty, 0);
    const prepTime = entries.length ? Math.max(...entries.map((i) => i.prepTime)) : 0;
    return { entries, total, count, prepTime };
  }

  function renderCart() {
    const { entries, total, count, prepTime } = getCartDetails();
    const listEl = $("cart-items");
    const clearBtn = $("btn-clear-cart");
    const noteBox = $("cart-note-box");
    const summaryEl = $("cart-summary");
    const mobileBar = $("mobile-cart-bar");

    if (entries.length === 0) {
      listEl.innerHTML = `
        <div class="empty-cart">
          <div class="empty-cart-icon">🍽️</div>
          <strong>Your tray is empty</strong>
          <p class="muted">Add snacks, meals, or coffee from the menu to place an order.</p>
        </div>`;
      clearBtn.classList.add("hidden");
      noteBox.classList.add("hidden");
      summaryEl.classList.add("hidden");
      mobileBar.classList.add("hidden");
      return;
    }

    clearBtn.classList.remove("hidden");
    noteBox.classList.remove("hidden");
    summaryEl.classList.remove("hidden");
    mobileBar.classList.remove("hidden");

    listEl.innerHTML = entries
      .map(
        (item) => `
      <div class="cart-row">
        <div>
          <div class="cart-row-name">${item.emoji} ${escapeHtml(item.name)}</div>
          <div class="cart-row-price">${formatINR(item.price)} × ${item.qty} = <strong>${formatINR(item.price * item.qty)}</strong></div>
        </div>
        <div class="qty-stepper">
          <button data-dec="${item.id}" aria-label="Remove one">−</button>
          <span>${item.qty}</span>
          <button data-inc="${item.id}" aria-label="Add one">+</button>
        </div>
      </div>`
      )
      .join("");

    $("cart-subtotal").textContent = formatINRFull(total);
    $("cart-prep-time").textContent = `~${prepTime} mins`;
    $("cart-total").textContent = formatINRFull(total);
    $("checkout-amount").textContent = formatINRFull(total);

    $("mobile-cart-count").textContent = `${count} item${count === 1 ? "" : "s"}`;
    $("mobile-cart-total").textContent = formatINR(total);
  }

  // =========================================================
  // CHECKOUT & DIGITAL QR RECEIPT
  // =========================================================
  function openCheckout() {
    const { entries, total } = getCartDetails();
    if (entries.length === 0) {
      showToast("Add items to your tray first!", "error");
      return;
    }
    $("checkout-amount").textContent = formatINRFull(total);
    openModal("modal-checkout");
  }

  function completeOrder() {
    const { entries, total } = getCartDetails();
    if (entries.length === 0) return;

    const methodInput = document.querySelector('input[name="payment-method"]:checked');
    const paymentMethod = methodInput ? methodInput.value : "WALLET";

    if (paymentMethod === "WALLET") {
      if (state.walletBalance < total) {
        showToast("Insufficient Campus Wallet balance! Top up or choose UPI.", "error");
        return;
      }
      state.walletBalance -= total;
    }

    const payBtn = $("btn-confirm-pay");
    const finalize = () => {
      const tokenNum = state.nextTokenNum++;
      const token = `A${tokenNum}`;
      const newOrder = {
        id: `ORD-${tokenNum}`,
        token,
        studentName: currentUser ? currentUser.name : "Student",
        rollNo: currentUser ? currentUser.rollNo : "GUEST",
        items: entries.map((e) => ({ id: e.id, name: e.name, price: e.price, qty: e.qty })),
        total,
        note: $("order-note").value.trim(),
        pickupSlot: selectedSlot,
        paymentMethod,
        paid: paymentMethod !== "COUNTER",
        status: "PENDING",
        counter: (tokenNum % 2) + 1,
        createdAt: Date.now(),
        isCurrentStudent: true,
      };

      state.orders.unshift(newOrder);
      cart = {};
      $("order-note").value = "";
      payBtn.disabled = false;
      payBtn.textContent = "Pay & Generate Token";

      closeModal("modal-checkout");
      persistAndRender();
      showToast(`Order confirmed! Token #${token} sent to kitchen.`, "success");
      openReceiptModal(newOrder.id);
    };

    if (paymentMethod === "UPI") {
      payBtn.disabled = true;
      payBtn.textContent = "Verifying UPI Payment...";
      setTimeout(finalize, 850);
    } else {
      finalize();
    }
  }

  function openReceiptModal(orderId) {
    openReceiptOrderId = orderId;
    renderReceiptModal();
    openModal("modal-receipt");
  }

  function renderReceiptModal() {
    if (!openReceiptOrderId) return;
    const order = state.orders.find((o) => o.id === openReceiptOrderId);
    if (!order) return;

    const qrPayload = `CAMPUSBITE|${order.token}|${order.rollNo}|${order.paid ? "PAID" : "DUE"}`;
    const qrSvg = CampusQR.renderQRCodeSVG(qrPayload, 175);

    const stepOrder = ["PENDING", "PREPARING", "READY", "COMPLETED"];
    const stepIdx = stepOrder.indexOf(order.status);

    $("receipt-body").innerHTML = `
      <div class="receipt-token-banner">
        <div class="muted" style="font-size:0.82rem;font-weight:700;">PICKUP TOKEN NUMBER</div>
        <div class="receipt-token-code">#${escapeHtml(order.token)}</div>
        <div style="font-size:0.86rem;margin-top:0.2rem;">
          Counter #${order.counter} • ${escapeHtml(order.pickupSlot)}
        </div>
      </div>

      <div class="status-stepper">
        <div class="step-item ${stepIdx >= 0 ? "done" : ""}">
          <div class="step-dot">1</div>Placed
        </div>
        <div class="step-item ${stepIdx >= 1 ? "done" : ""}">
          <div class="step-dot">2</div>Cooking
        </div>
        <div class="step-item ${stepIdx >= 2 ? "done" : ""}">
          <div class="step-dot">3</div>Ready
        </div>
        <div class="step-item ${stepIdx >= 3 ? "done" : ""}">
          <div class="step-dot">4</div>Picked Up
        </div>
      </div>

      <div class="qr-box">
        <div class="qr-frame">${qrSvg}</div>
        <div class="small-note" style="margin-top:0.45rem;">
          QR Payload: <code>${escapeHtml(qrPayload)}</code>
        </div>
      </div>

      <div style="border-top:1px solid var(--border);padding-top:0.75rem;font-size:0.9rem;">
        <div style="display:flex;justify-content:space-between;margin-bottom:0.4rem;">
          <span>Student</span>
          <strong>${escapeHtml(order.studentName)} (${escapeHtml(order.rollNo)})</strong>
        </div>
        <div style="display:flex;justify-content:space-between;margin-bottom:0.4rem;">
          <span>Payment (${escapeHtml(order.paymentMethod)})</span>
          <span class="pay-tag ${order.paid ? "paid" : "unpaid"}">${order.paid ? "PAID" : "PAY AT COUNTER"}</span>
        </div>
        <ul class="ticket-items" style="margin-top:0.6rem;border-top:1px dashed var(--border);padding-top:0.5rem;">
          ${order.items
            .map(
              (i) => `<li><span>${i.qty}× ${escapeHtml(i.name)}</span><strong>${formatINR(i.price * i.qty)}</strong></li>`
            )
            .join("")}
        </ul>
        <div style="display:flex;justify-content:space-between;font-size:1.05rem;font-weight:800;margin-top:0.4rem;">
          <span>Total</span>
          <span>${formatINRFull(order.total)}</span>
        </div>
      </div>
    `;
  }

  function renderMyOrdersModal() {
    const myOrders = getMyOrders();
    const el = $("my-orders-list");
    if (myOrders.length === 0) {
      el.innerHTML = `<p class="muted">You haven't placed any orders yet.</p>`;
      return;
    }

    el.innerHTML = myOrders
      .map(
        (o) => `
      <div class="history-row">
        <div>
          <strong>#${escapeHtml(o.token)}</strong> • ${o.items.map((i) => `${i.qty}× ${escapeHtml(i.name)}`).join(", ")}
          <div class="muted" style="font-size:0.8rem;">
            ${timeAgo(o.createdAt)} • ${escapeHtml(o.pickupSlot)} • ${formatINR(o.total)}
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:0.5rem;">
          <span class="pay-tag ${o.status === "READY" || o.status === "COMPLETED" ? "paid" : "unpaid"}">
            ${escapeHtml(o.status)}
          </span>
          <button class="btn-secondary btn-sm" data-open-receipt="${o.id}">QR Receipt</button>
        </div>
      </div>`
      )
      .join("");
  }

  // =========================================================
  // KITCHEN / STAFF DASHBOARD RENDERING
  // =========================================================
  function renderKitchen() {
    const pending = state.orders.filter((o) => o.status === "PENDING");
    const preparing = state.orders.filter((o) => o.status === "PREPARING");
    const ready = state.orders.filter((o) => o.status === "READY");
    const completed = state.orders.filter((o) => o.status === "COMPLETED");
    const revenue = state.orders
      .filter((o) => o.paid)
      .reduce((sum, o) => sum + o.total, 0);

    $("kpi-pending").textContent = pending.length;
    $("kpi-preparing").textContent = preparing.length;
    $("kpi-ready").textContent = ready.length;
    $("kpi-completed").textContent = completed.length;
    $("kpi-revenue").textContent = formatINR(revenue);

    $("col-count-pending").textContent = pending.length;
    $("col-count-preparing").textContent = preparing.length;
    $("col-count-ready").textContent = ready.length;

    const renderTicket = (o, btnHtml) => `
      <article class="order-ticket">
        <div class="ticket-top">
          <span class="token-badge">#${escapeHtml(o.token)}</span>
          <span class="pay-tag ${o.paid ? "paid" : "unpaid"}">${o.paid ? `${escapeHtml(o.paymentMethod)} PAID` : "CASH DUE"}</span>
        </div>
        <div class="ticket-meta">
          ${escapeHtml(o.studentName)} (${escapeHtml(o.rollNo)}) • ${escapeHtml(o.pickupSlot)} • ${timeAgo(o.createdAt)}
        </div>
        <ul class="ticket-items">
          ${o.items.map((i) => `<li><span>${i.qty}× ${escapeHtml(i.name)}</span><span>${formatINR(i.price * i.qty)}</span></li>`).join("")}
        </ul>
        ${o.note ? `<div class="ticket-note">📝 ${escapeHtml(o.note)}</div>` : ""}
        <div class="ticket-footer">
          <strong>${formatINR(o.total)}</strong>
          ${btnHtml}
        </div>
      </article>`;

    $("col-list-pending").innerHTML = pending.length
      ? pending
          .map((o) =>
            renderTicket(
              o,
              `<button class="btn-blue btn-sm" data-advance="${o.id}" data-next="PREPARING">Accept &amp; Cook →</button>`
            )
          )
          .join("")
      : `<p class="muted" style="text-align:center;padding:1.5rem 0;">No incoming orders</p>`;

    $("col-list-preparing").innerHTML = preparing.length
      ? preparing
          .map((o) =>
            renderTicket(
              o,
              `<button class="btn-success btn-sm" data-advance="${o.id}" data-next="READY">Mark Ready ✓</button>`
            )
          )
          .join("")
      : `<p class="muted" style="text-align:center;padding:1.5rem 0;">Nothing on stove</p>`;

    $("col-list-ready").innerHTML = ready.length
      ? ready
          .map((o) =>
            renderTicket(
              o,
              `<button class="btn-primary btn-sm" data-advance="${o.id}" data-next="COMPLETED">${
                o.paid ? "Mark Collected ✓" : "Collect Cash & Complete"
              }</button>`
            )
          )
          .join("")
      : `<p class="muted" style="text-align:center;padding:1.5rem 0;">Counter clear</p>`;

    // Stock grid
    $("kitchen-stock-grid").innerHTML = state.menu
      .map(
        (m) => `
      <div class="stock-item">
        <div class="stock-item-info">
          <span class="stock-emoji">${m.emoji}</span>
          <div>
            <strong>${escapeHtml(m.name)}</strong>
            <div class="muted" style="font-size:0.78rem;">${formatINR(m.price)} • ${escapeHtml(m.category)}</div>
          </div>
        </div>
        <button class="switch-btn ${m.available ? "in-stock" : "out-stock"}" data-toggle-stock="${m.id}">
          ${m.available ? "● In Stock" : "✕ Sold Out"}
        </button>
      </div>`
      )
      .join("");

    // History
    const histEl = $("kitchen-history-list");
    histEl.innerHTML = completed.length
      ? completed
          .map(
            (o) => `
        <div class="history-row">
          <div>
            <strong>#${escapeHtml(o.token)}</strong> • ${escapeHtml(o.studentName)} (${escapeHtml(o.rollNo)})
            <div class="muted" style="font-size:0.8rem;">
              ${o.items.map((i) => `${i.qty}× ${escapeHtml(i.name)}`).join(", ")}
            </div>
          </div>
          <div>
            <strong>${formatINR(o.total)}</strong>
            <span class="pay-tag paid" style="margin-left:0.5rem;">COLLECTED</span>
          </div>
        </div>`
          )
          .join("")
      : `<p class="muted">No completed orders yet.</p>`;
  }

  function advanceOrder(orderId, nextStatus) {
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) return;
    order.status = nextStatus;
    if (nextStatus === "COMPLETED") order.paid = true;
    persistAndRender();
    showToast(`Token #${order.token} moved to ${nextStatus}`, "success");
  }

  function simulateIncomingOrder() {
    const available = state.menu.filter((m) => m.available);
    if (available.length === 0) {
      showToast("All menu items are sold out!", "error");
      return;
    }
    const sampleStudents = [
      { name: "Diya Kapoor", roll: "22CS019" },
      { name: "Rohan Deshmukh", roll: "21ME054" },
      { name: "Ananya Iyer", roll: "23EC008" },
      { name: "Vikram Joshi", roll: "21IT042" },
    ];
    const student = sampleStudents[Math.floor(Math.random() * sampleStudents.length)];
    const pick1 = available[Math.floor(Math.random() * available.length)];
    const pick2 = available[Math.floor(Math.random() * available.length)];
    const items = [{ id: pick1.id, name: pick1.name, price: pick1.price, qty: 1 }];
    if (pick2.id !== pick1.id) {
      items.push({ id: pick2.id, name: pick2.name, price: pick2.price, qty: 1 });
    }
    const total = items.reduce((s, i) => s + i.price * i.qty, 0);
    const tokenNum = state.nextTokenNum++;
    const token = `A${tokenNum}`;

    state.orders.unshift({
      id: `ORD-${tokenNum}`,
      token,
      studentName: student.name,
      rollNo: student.roll,
      items,
      total,
      note: "",
      pickupSlot: "ASAP (Now)",
      paymentMethod: "UPI",
      paid: true,
      status: "PENDING",
      counter: (tokenNum % 2) + 1,
      createdAt: Date.now(),
      isCurrentStudent: false,
    });
    persistAndRender();
    showToast(`New simulated order #${token} from ${student.name}!`, "info");
  }

  function openVerifyModal() {
    const readyTokens = state.orders.filter((o) => o.status === "READY");
    $("quick-ready-tokens").innerHTML = readyTokens.length
      ? `<span class="muted" style="font-size:0.78rem;width:100%;">Quick-fill ready tokens:</span>` +
        readyTokens
          .map(
            (o) =>
              `<button type="button" class="btn-ghost btn-sm" data-fill-token="${escapeHtml(o.token)}">#${escapeHtml(o.token)}</button>`
          )
          .join("")
      : `<span class="muted" style="font-size:0.8rem;">No orders currently in Ready queue.</span>`;

    $("verify-token-input").value = "";
    $("verify-result-box").innerHTML = "";
    openModal("modal-qr-verify");
  }

  function verifyToken() {
    const raw = $("verify-token-input").value.trim().toUpperCase();
    if (!raw) return;

    // Supports plain "A101", "#A101", or QR payload "CAMPUSBITE|A101|21EC018|PAID"
    let tokenQuery = raw.replace(/^#/, "");
    if (raw.includes("|")) {
      const parts = raw.split("|");
      tokenQuery = (parts[1] || "").trim();
    }

    const order = state.orders.find((o) => o.token.toUpperCase() === tokenQuery);
    const box = $("verify-result-box");
    if (!order) {
      box.innerHTML = `<div class="verify-result" style="border-color:var(--red);color:#991b1b;">
        ❌ Token <strong>${escapeHtml(tokenQuery)}</strong> not found.
      </div>`;
      return;
    }

    box.innerHTML = `
      <div class="verify-result">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong style="font-size:1.1rem;">#${escapeHtml(order.token)} — ${escapeHtml(order.studentName)}</strong>
          <span class="pay-tag ${order.paid ? "paid" : "unpaid"}">${order.paid ? "PAID" : "COLLECT CASH"}</span>
        </div>
        <div class="muted" style="font-size:0.82rem;margin:0.25rem 0 0.5rem;">
          Status: <strong>${escapeHtml(order.status)}</strong> • Total: <strong>${formatINR(order.total)}</strong>
        </div>
        <ul class="ticket-items">
          ${order.items.map((i) => `<li><span>${i.qty}× ${escapeHtml(i.name)}</span></li>`).join("")}
        </ul>
        ${
          order.status !== "COMPLETED"
            ? `<button class="btn-success btn-block btn-sm" data-verify-complete="${order.id}">
                ✓ Confirm Handover &amp; Mark Collected
              </button>`
            : `<div class="muted">Already collected.</div>`
        }
      </div>`;
  }

  // =========================================================
  // LIVE TOKEN DISPLAY BOARD RENDERING
  // =========================================================
  function renderBoard() {
    const preparing = state.orders.filter(
      (o) => o.status === "PREPARING" || o.status === "PENDING"
    );
    const ready = state.orders.filter((o) => o.status === "READY");

    $("board-preparing-list").innerHTML = preparing.length
      ? preparing
          .map(
            (o) => `
        <div class="board-token-card">
          <div class="board-token-num">#${escapeHtml(o.token)}</div>
          <div class="board-token-name">${escapeHtml(o.studentName)}</div>
        </div>`
          )
          .join("")
      : `<div style="color:#64748b;">No orders preparing right now.</div>`;

    $("board-ready-list").innerHTML = ready.length
      ? ready
          .map(
            (o) => `
        <div class="board-token-card ready-card">
          <div class="board-token-num">#${escapeHtml(o.token)}</div>
          <div class="board-token-name">${escapeHtml(o.studentName)} • Counter #${o.counter}</div>
        </div>`
          )
          .join("")
      : `<div style="color:#64748b;">Waiting for next batch...</div>`;

    const estWait = Math.max(3, preparing.length * 3 + 2);
    $("board-ticker-text").textContent =
      `Kitchen open • ${preparing.length} preparing • ${ready.length} ready for pickup • Avg wait time: ~${estWait} mins`;
  }

  function updateClock() {
    const el = $("board-clock");
    if (el) {
      el.textContent = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
    }
  }

  // =========================================================
  // MASTER RENDER & EVENT LISTENERS
  // =========================================================
  function renderAll() {
    renderHeader();
    renderStudentHero();
    renderCategories();
    renderMenu();
    renderCart();
    renderKitchen();
    renderBoard();
    if (!$("modal-receipt").classList.contains("hidden")) renderReceiptModal();
    if (!$("modal-my-orders").classList.contains("hidden")) renderMyOrdersModal();
  }

  function bindEvents() {
    // Auth events
    $("tab-login").addEventListener("click", () => switchAuthTab("login"));
    $("tab-register").addEventListener("click", () => switchAuthTab("register"));
    $("login-role-student").addEventListener("click", () => setLoginRole("student"));
    $("login-role-kitchen").addEventListener("click", () => setLoginRole("kitchen"));

    $("btn-toggle-pw").addEventListener("click", () => {
      const pw = $("login-password");
      pw.type = pw.type === "password" ? "text" : "password";
    });

    $("btn-fill-student").addEventListener("click", () => {
      setLoginRole("student");
      $("login-id").value = "21CS045";
      $("login-password").value = "student123";
    });

    $("btn-fill-kitchen").addEventListener("click", () => {
      setLoginRole("kitchen");
      $("login-id").value = "staff01";
      $("login-password").value = "kitchen123";
    });

    $("login-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const res = CampusData.authenticate(
        $("login-id").value,
        $("login-password").value,
        loginRole
      );
      if (!res.ok) {
        $("login-error").textContent = res.error;
        $("login-error").classList.remove("hidden");
        return;
      }
      $("login-error").classList.add("hidden");
      $("login-password").value = "";
      currentUser = res.user;
      activeView = currentUser.role === "kitchen" ? "kitchen" : "student";
      applyAuthUI();
      showToast(`Welcome, ${currentUser.name}!`, "success");
    });

    $("register-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const res = CampusData.registerStudent({
        name: $("reg-name").value,
        rollNo: $("reg-roll").value,
        dept: $("reg-dept").value,
        email: $("reg-email").value,
        password: $("reg-password").value,
      });
      if (!res.ok) {
        $("register-error").textContent = res.error;
        $("register-error").classList.remove("hidden");
        return;
      }
      $("register-error").classList.add("hidden");
      $("register-form").reset();
      currentUser = res.user;
      activeView = "student";
      applyAuthUI();
      showToast(`Account created! Welcome, ${currentUser.name}!`, "success");
    });

    $("btn-logout").addEventListener("click", () => {
      CampusData.clearSession();
      currentUser = null;
      cart = {};
      applyAuthUI();
      showToast("Signed out successfully.", "info");
    });

    // View switcher
    document.querySelectorAll(".role-btn").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.view));
    });

    // Kitchen subtabs
    document.querySelectorAll(".subtab").forEach((btn) => {
      btn.addEventListener("click", () => switchKitchenTab(btn.dataset.ktab));
    });

    // Search & Veg filter
    $("menu-search").addEventListener("input", (e) => {
      searchQuery = e.target.value;
      renderMenu();
    });

    $("filter-veg-only").addEventListener("change", (e) => {
      vegOnly = e.target.checked;
      renderMenu();
    });

    // Category click delegation
    $("category-pills").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cat]");
      if (!btn) return;
      activeCategory = btn.dataset.cat;
      renderCategories();
      renderMenu();
    });

    // Global click delegation for dynamic buttons
    document.body.addEventListener("click", (e) => {
      const incBtn = e.target.closest("[data-inc]");
      if (incBtn) {
        const id = incBtn.dataset.inc;
        cart[id] = (cart[id] || 0) + 1;
        renderMenu();
        renderCart();
        return;
      }

      const decBtn = e.target.closest("[data-dec]");
      if (decBtn) {
        const id = decBtn.dataset.dec;
        if (cart[id] > 1) cart[id] -= 1;
        else delete cart[id];
        renderMenu();
        renderCart();
        return;
      }

      const receiptBtn = e.target.closest("[data-open-receipt]");
      if (receiptBtn) {
        closeModal("modal-my-orders");
        openReceiptModal(receiptBtn.dataset.openReceipt);
        return;
      }

      const advBtn = e.target.closest("[data-advance]");
      if (advBtn) {
        advanceOrder(advBtn.dataset.advance, advBtn.dataset.next);
        return;
      }

      const stockBtn = e.target.closest("[data-toggle-stock]");
      if (stockBtn) {
        const item = state.menu.find((m) => m.id === stockBtn.dataset.toggleStock);
        if (item) {
          item.available = !item.available;
          persistAndRender();
          showToast(
            `${item.name} marked ${item.available ? "In Stock" : "Sold Out"}`,
            item.available ? "success" : "info"
          );
        }
        return;
      }

      const fillBtn = e.target.closest("[data-fill-token]");
      if (fillBtn) {
        $("verify-token-input").value = fillBtn.dataset.fillToken;
        verifyToken();
        return;
      }

      const verifyCompBtn = e.target.closest("[data-verify-complete]");
      if (verifyCompBtn) {
        advanceOrder(verifyCompBtn.dataset.verifyComplete, "COMPLETED");
        closeModal("modal-qr-verify");
        return;
      }

      const closeBtn = e.target.closest("[data-close]");
      if (closeBtn) {
        closeModal(closeBtn.dataset.close);
        return;
      }

      if (e.target.classList.contains("modal-overlay")) {
        e.target.classList.add("hidden");
        if (e.target.id === "modal-receipt") openReceiptOrderId = null;
      }
    });

    // Clear cart
    $("btn-clear-cart").addEventListener("click", () => {
      cart = {};
      renderMenu();
      renderCart();
    });

    // Checkout triggers
    $("btn-proceed-checkout").addEventListener("click", openCheckout);
    $("btn-mobile-checkout").addEventListener("click", openCheckout);
    $("btn-confirm-pay").addEventListener("click", completeOrder);

    // Pickup slots
    $("pickup-slot-grid").addEventListener("click", (e) => {
      const btn = e.target.closest(".slot-btn");
      if (!btn) return;
      selectedSlot = btn.dataset.slot;
      document.querySelectorAll(".slot-btn").forEach((b) => b.classList.toggle("active", b === btn));
    });

    // Payment method radio styling
    document.querySelectorAll('input[name="payment-method"]').forEach((radio) => {
      radio.addEventListener("change", () => {
        document.querySelectorAll(".pay-option").forEach((label) => {
          label.classList.toggle("selected", label.contains(radio));
        });
        $("upi-id-box").classList.toggle("hidden", radio.value !== "UPI");
      });
    });

    // My orders
    $("btn-view-my-orders").addEventListener("click", () => {
      renderMyOrdersModal();
      openModal("modal-my-orders");
    });

    // Wallet top-up
    $("header-wallet-pill").addEventListener("click", () => openModal("modal-topup"));
    document.querySelectorAll(".topup-amt").forEach((btn) => {
      btn.addEventListener("click", () => {
        const amt = Number(btn.dataset.amt);
        state.walletBalance += amt;
        persistAndRender();
        closeModal("modal-topup");
        showToast(`Added ₹${amt} to Campus Wallet!`, "success");
      });
    });

    // Kitchen actions
    $("btn-simulate-order").addEventListener("click", simulateIncomingOrder);
    $("btn-open-qr-verify").addEventListener("click", openVerifyModal);
    $("btn-run-verify").addEventListener("click", verifyToken);
    $("verify-token-input").addEventListener("keydown", (e) => {
      if (e.key === "Enter") verifyToken();
    });

    // Cross-tab live sync
    CampusData.subscribeSync(() => {
      state = CampusData.loadState();
      renderAll();
    });
  }

  // Initialize
  bindEvents();
  updateClock();
  setInterval(updateClock, 1000);
  applyAuthUI();
})();
