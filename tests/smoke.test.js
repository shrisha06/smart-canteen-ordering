"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");

function testSyntax() {
  const jsFiles = ["js/qr.js", "js/data.js", "js/app.js"];
  for (const rel of jsFiles) {
    const code = fs.readFileSync(path.join(root, rel), "utf8");
    new vm.Script(code, { filename: rel });
  }
  console.log("PASS: JavaScript syntax valid for qr.js, data.js, app.js");
}

function testHtmlElementIds() {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const appCode = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
  const ids = [...new Set([...appCode.matchAll(/\$\("([^"]+)"\)/g)].map((m) => m[1]))];
  const missing = ids.filter((id) => !html.includes(`id="${id}"`));
  assert.strictEqual(missing.length, 0, `Missing HTML IDs: ${missing.join(", ")}`);
  console.log(`PASS: Verified ${ids.length} DOM element IDs in index.html`);
}

function testQRGenerator() {
  const qrCode = fs.readFileSync(path.join(root, "js/qr.js"), "utf8");
  const win = { TextEncoder };
  win.window = win;
  vm.runInNewContext(qrCode, win);

  for (const payload of [
    "CAMPUSBITE|A101",
    "CAMPUSBITE|A105|21CS045|PAID",
    "CAMPUSBITE|A105|21CS045|PAID|COUNTER-1-LUNCH-SLOT",
  ]) {
    const svg = win.CampusQR.renderQRCodeSVG(payload, 180);
    assert(svg.startsWith("<svg "), "QR output must start with <svg");
    assert(svg.includes("<rect "), "QR output must contain <rect elements");
  }
  console.log("PASS: QR code SVG generation verified across Versions 1-3");
}

function testDataStoreAndAuth() {
  const dataCode = fs.readFileSync(path.join(root, "js/data.js"), "utf8");
  const store = new Map();
  const win = {
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
    addEventListener: () => {},
    BroadcastChannel: undefined,
  };
  win.window = win;
  vm.runInNewContext(dataCode, win);

  const state = win.CampusData.loadState();
  assert.strictEqual(state.menu.length, 12, "Expected 12 seeded menu items");
  assert.strictEqual(state.orders.length, 4, "Expected 4 seeded orders");

  assert.strictEqual(win.CampusData.authenticate("21CS045", "wrong", "student").ok, false);
  assert.strictEqual(win.CampusData.authenticate("21CS045", "student123", "kitchen").ok, false);

  const stu = win.CampusData.authenticate("21CS045", "student123", "student");
  assert.strictEqual(stu.ok, true);
  assert.strictEqual(stu.user.rollNo, "21CS045");

  const staff = win.CampusData.authenticate("staff01", "kitchen123", "kitchen");
  assert.strictEqual(staff.ok, true);
  assert.strictEqual(staff.user.role, "kitchen");

  const reg = win.CampusData.registerStudent({
    name: "Test Student",
    rollNo: "23CS099",
    email: "test23@campus.edu",
    dept: "CSE",
    password: "pass123",
  });
  assert.strictEqual(reg.ok, true);
  assert.strictEqual(win.CampusData.authenticate("test23@campus.edu", "pass123", "student").ok, true);

  win.CampusData.clearSession();
  assert.strictEqual(win.CampusData.getSession(), null);
  console.log("PASS: Store persistence, login validation, role isolation, and registration verified");
}

testSyntax();
testHtmlElementIds();
testQRGenerator();
testDataStoreAndAuth();
console.log("ALL TESTS PASSED");
