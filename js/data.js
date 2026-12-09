/* =========================================================
   CampusBite — Canteen Data, Persistence & Cross-Tab Sync
   ========================================================= */
(function (global) {
  "use strict";

  const STORAGE_KEY = "campusbite_state_v1";
  const USERS_KEY = "campusbite_users_v1";
  const SESSION_KEY = "campusbite_session_v1";
  const CHANNEL_NAME = "campusbite_sync_v1";

  const DEFAULT_USERS = [
    {
      id: "u-stu-1",
      role: "student",
      username: "21CS045",
      email: "aarav@campus.edu",
      password: "student123",
      name: "Aarav Sharma",
      rollNo: "21CS045",
      dept: "CSE 3rd Yr",
    },
    {
      id: "u-stu-2",
      role: "student",
      username: "22EC019",
      email: "diya@campus.edu",
      password: "diya123",
      name: "Diya Kapoor",
      rollNo: "22EC019",
      dept: "ECE 2nd Yr",
    },
    {
      id: "u-staff-1",
      role: "kitchen",
      username: "staff01",
      email: "kitchen@campus.edu",
      password: "kitchen123",
      name: "Chef Raj",
      rollNo: "STAFF-01",
      dept: "Central Canteen",
    },
  ];

  const INITIAL_MENU = [
    {
      id: "m1",
      name: "Crispy Samosa (2 pcs)",
      category: "Breakfast & Snacks",
      price: 30,
      prepTime: 3,
      veg: true,
      tag: "Bestseller",
      emoji: "🥟",
      bg: "linear-gradient(135deg, #fef3c7, #fde68a)",
      desc: "Hot flaky samosas served with mint & tamarind chutney.",
      available: true,
    },
    {
      id: "m2",
      name: "Masala Dosa",
      category: "South Indian",
      price: 65,
      prepTime: 6,
      veg: true,
      tag: "Popular",
      emoji: "🥞",
      bg: "linear-gradient(135deg, #ffedd5, #fed7aa)",
      desc: "Crispy golden crepe stuffed with spiced potato masala & sambar.",
      available: true,
    },
    {
      id: "m3",
      name: "Idli Vada Combo",
      category: "South Indian",
      price: 50,
      prepTime: 4,
      veg: true,
      tag: "Fast Prep",
      emoji: "🍚",
      bg: "linear-gradient(135deg, #e0f2fe, #bae6fd)",
      desc: "2 steamed idlis + 1 crispy medu vada with coconut chutney.",
      available: true,
    },
    {
      id: "m4",
      name: "Paneer Tikka Roll",
      category: "Breakfast & Snacks",
      price: 85,
      prepTime: 7,
      veg: true,
      tag: "Chef Special",
      emoji: "🌯",
      bg: "linear-gradient(135deg, #fee2e2, #fecaca)",
      desc: "Char-grilled paneer cubes wrapped in soft paratha with mayo.",
      available: true,
    },
    {
      id: "m5",
      name: "Chicken Kathi Roll",
      category: "Breakfast & Snacks",
      price: 105,
      prepTime: 8,
      veg: false,
      tag: "Spicy",
      emoji: "🍗",
      bg: "linear-gradient(135deg, #ffe4e6, #fecdd3)",
      desc: "Spiced roasted chicken strips tossed with onions & green chili.",
      available: true,
    },
    {
      id: "m6",
      name: "Student Veg Thali",
      category: "Meals & Combos",
      price: 110,
      prepTime: 6,
      veg: true,
      tag: "Value Meal",
      emoji: "🍱",
      bg: "linear-gradient(135deg, #dcfce7, #bbf7d0)",
      desc: "Dal tadka, paneer sabzi, 3 rotis, jeera rice, salad & gulab jamun.",
      available: true,
    },
    {
      id: "m7",
      name: "Chole Bhature",
      category: "Meals & Combos",
      price: 90,
      prepTime: 7,
      veg: true,
      tag: "Campus Hit",
      emoji: "🍛",
      bg: "linear-gradient(135deg, #fef9c3, #fef08a)",
      desc: "2 fluffy bhature paired with rich Amritsari chole & pickle.",
      available: true,
    },
    {
      id: "m8",
      name: "Cheese Masala Maggi",
      category: "Breakfast & Snacks",
      price: 55,
      prepTime: 5,
      veg: true,
      tag: "Quick Bite",
      emoji: "🍜",
      bg: "linear-gradient(135deg, #fef3c7, #fcd34d)",
      desc: "Classic hostel-style masala noodles topped with melted cheddar.",
      available: true,
    },
    {
      id: "m9",
      name: "Classic Cold Coffee",
      category: "Beverages",
      price: 60,
      prepTime: 3,
      veg: true,
      tag: "Chilled",
      emoji: "🧋",
      bg: "linear-gradient(135deg, #e7e5e4, #d6d3d1)",
      desc: "Creamy blended espresso cold coffee topped with cocoa dust.",
      available: true,
    },
    {
      id: "m10",
      name: "Adrak Masala Chai",
      category: "Beverages",
      price: 20,
      prepTime: 2,
      veg: true,
      tag: "Fast Prep",
      emoji: "☕",
      bg: "linear-gradient(135deg, #fed7aa, #fdba74)",
      desc: "Freshly brewed ginger-cardamom tea in an eco-friendly kulhad.",
      available: true,
    },
    {
      id: "m11",
      name: "Mango Lassi",
      category: "Beverages",
      price: 50,
      prepTime: 2,
      veg: true,
      tag: "Refreshing",
      emoji: "🥭",
      bg: "linear-gradient(135deg, #fef08a, #fde047)",
      desc: "Thick Alphonso mango yogurt smoothie served chilled.",
      available: true,
    },
    {
      id: "m12",
      name: "Chocolate Brownie",
      category: "Desserts",
      price: 65,
      prepTime: 2,
      veg: true,
      tag: "Sweet Treat",
      emoji: "🍫",
      bg: "linear-gradient(135deg, #ede9fe, #ddd6fe)",
      desc: "Warm fudgy walnut brownie drizzled with dark chocolate sauce.",
      available: true,
    },
  ];

  function createSeedState() {
    const now = Date.now();
    return {
      walletBalance: 500,
      nextTokenNum: 105,
      menu: INITIAL_MENU.map((item) => ({ ...item })),
      orders: [
        {
          id: "ORD-101",
          token: "A101",
          studentName: "Riya Verma",
          rollNo: "21EC018",
          items: [
            { id: "m2", name: "Masala Dosa", price: 65, qty: 1 },
            { id: "m10", name: "Adrak Masala Chai", price: 20, qty: 1 },
          ],
          total: 85,
          note: "Crispy dosa please",
          pickupSlot: "ASAP (Now)",
          paymentMethod: "UPI",
          paid: true,
          status: "READY",
          counter: 1,
          createdAt: now - 8 * 60000,
          isCurrentStudent: false,
        },
        {
          id: "ORD-102",
          token: "A102",
          studentName: "Kabir Mehta",
          rollNo: "22ME031",
          items: [
            { id: "m6", name: "Student Veg Thali", price: 110, qty: 1 },
            { id: "m11", name: "Mango Lassi", price: 50, qty: 1 },
          ],
          total: 160,
          note: "",
          pickupSlot: "ASAP (Now)",
          paymentMethod: "WALLET",
          paid: true,
          status: "PREPARING",
          counter: 2,
          createdAt: now - 4 * 60000,
          isCurrentStudent: false,
        },
        {
          id: "ORD-103",
          token: "A103",
          studentName: "Sneha Nair",
          rollNo: "21CS072",
          items: [
            { id: "m8", name: "Cheese Masala Maggi", price: 55, qty: 2 },
            { id: "m9", name: "Classic Cold Coffee", price: 60, qty: 1 },
          ],
          total: 170,
          note: "Less spicy",
          pickupSlot: "ASAP (Now)",
          paymentMethod: "UPI",
          paid: true,
          status: "PENDING",
          counter: 1,
          createdAt: now - 90000,
          isCurrentStudent: false,
        },
        {
          id: "ORD-104",
          token: "A104",
          studentName: "Aarav Sharma",
          rollNo: "21CS045",
          items: [
            { id: "m1", name: "Crispy Samosa (2 pcs)", price: 30, qty: 1 },
            { id: "m9", name: "Classic Cold Coffee", price: 60, qty: 1 },
          ],
          total: 90,
          note: "Extra mint chutney",
          pickupSlot: "ASAP (Now)",
          paymentMethod: "WALLET",
          paid: true,
          status: "COMPLETED",
          counter: 1,
          createdAt: now - 45 * 60000,
          isCurrentStudent: true,
        },
      ],
    };
  }

  let channel = null;
  try {
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(CHANNEL_NAME);
    }
  } catch (_) {
    channel = null;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seed = createSeedState();
        saveState(seed, false);
        return seed;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.menu) || !Array.isArray(parsed.orders)) {
        throw new Error("Invalid state");
      }
      return parsed;
    } catch (_) {
      const seed = createSeedState();
      saveState(seed, false);
      return seed;
    }
  }

  function saveState(state, broadcast = true) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      if (broadcast && channel) {
        channel.postMessage({ type: "STATE_UPDATED", at: Date.now() });
      }
    } catch (err) {
      console.error("Failed saving state:", err);
    }
  }

  function resetState() {
    const seed = createSeedState();
    saveState(seed, true);
    return seed;
  }

  function subscribeSync(callback) {
    window.addEventListener("storage", (e) => {
      if (e.key === STORAGE_KEY) callback();
    });
    if (channel) {
      channel.addEventListener("message", (e) => {
        if (e.data && e.data.type === "STATE_UPDATED") callback();
      });
    }
  }

  function loadUsers() {
    try {
      const raw = localStorage.getItem(USERS_KEY);
      if (!raw) {
        localStorage.setItem(USERS_KEY, JSON.stringify(DEFAULT_USERS));
        return DEFAULT_USERS.map((u) => ({ ...u }));
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length ? parsed : DEFAULT_USERS.map((u) => ({ ...u }));
    } catch (_) {
      return DEFAULT_USERS.map((u) => ({ ...u }));
    }
  }

  function authenticate(identifier, password, role) {
    const cleanId = String(identifier || "").trim().toLowerCase();
    const pass = String(password || "");
    if (!cleanId || !pass) {
      return { ok: false, error: "Please enter both your ID/email and password." };
    }
    const users = loadUsers();
    const match = users.find(
      (u) =>
        u.role === role &&
        (u.username.toLowerCase() === cleanId || u.email.toLowerCase() === cleanId)
    );
    if (!match || match.password !== pass) {
      return {
        ok: false,
        error: `Invalid ${role === "kitchen" ? "staff" : "student"} credentials. Please check and try again.`,
      };
    }
    const { password: _, ...safeUser } = match;
    setSession(safeUser);
    return { ok: true, user: safeUser };
  }

  function registerStudent({ name, rollNo, email, dept, password }) {
    const cleanName = String(name || "").trim();
    const cleanRoll = String(rollNo || "").trim().toUpperCase();
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanDept = String(dept || "").trim() || "Student";
    const pass = String(password || "");

    if (!cleanName || !cleanRoll || !cleanEmail || pass.length < 4) {
      return {
        ok: false,
        error: "Fill all fields and use a password of at least 4 characters.",
      };
    }

    const users = loadUsers();
    const exists = users.some(
      (u) => u.username.toLowerCase() === cleanRoll.toLowerCase() || u.email.toLowerCase() === cleanEmail
    );
    if (exists) {
      return { ok: false, error: "An account with this Roll No or Email already exists." };
    }

    const newUser = {
      id: "u-" + Date.now(),
      role: "student",
      username: cleanRoll,
      email: cleanEmail,
      password: pass,
      name: cleanName,
      rollNo: cleanRoll,
      dept: cleanDept,
    };
    users.push(newUser);
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
    const { password: _, ...safeUser } = newUser;
    setSession(safeUser);
    return { ok: true, user: safeUser };
  }

  function getSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function setSession(user) {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    } catch (_) {}
  }

  function clearSession() {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch (_) {}
  }

  global.CampusData = {
    loadState,
    saveState,
    resetState,
    subscribeSync,
    authenticate,
    registerStudent,
    getSession,
    clearSession,
  };
})(window);
