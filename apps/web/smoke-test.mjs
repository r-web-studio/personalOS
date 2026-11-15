import { spawn } from "child_process";
import http from "http";

const PORT = 3009;
const BASE_URL = `http://localhost:${PORT}`;

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function run() {
  console.log("Starting Next.js production server on port", PORT);
  const server = spawn("pnpm", ["--filter", "web", "start", "--port", String(PORT)], {
    shell: true,
    stdio: "pipe",
    env: { ...process.env, PORT: String(PORT) },
  });

  server.stdout.on("data", (d) => {
    const str = d.toString();
    if (str.includes("Ready in") || str.includes("started server on")) {
      console.log("[server stdout]", str.trim());
    }
  });

  server.stderr.on("data", (d) => {
    // console.error("[server stderr]", d.toString().trim());
  });

  // Wait for server to come up
  let ready = false;
  for (let i = 0; i < 40; i++) {
    await wait(500);
    try {
      const res = await fetch(`${BASE_URL}/login`);
      if (res.status === 200) {
        ready = true;
        break;
      }
    } catch {}
  }

  if (!ready) {
    server.kill();
    throw new Error("Server failed to start in time");
  }

  console.log("Server ready! Beginning smoke checks...");
  let cookie = "";

  try {
    const testEmail = `smoke_full_${Date.now()}@test.local`;
    const testPassword = "Password123!Secure";

    // 1. Register
    console.log("1. Register test user...");
    const regRes = await fetch(`${BASE_URL}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: testEmail, password: testPassword, name: "Smoke Tester" }),
    });
    if (regRes.status !== 200 && regRes.status !== 201) {
      const errBody = await regRes.text();
      throw new Error(`Register failed with status ${regRes.status}: ${errBody}`);
    }
    const setCookie = regRes.headers.get("set-cookie");
    if (!setCookie) throw new Error("No set-cookie returned on register");
    cookie = setCookie.split(";")[0];
    console.log("✓ Register OK, got cookie");

    // 2. Auth me
    console.log("2. Check /api/auth/me...");
    const meRes = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { Cookie: cookie },
    });
    if (meRes.status !== 200) throw new Error(`/api/auth/me failed: ${meRes.status}`);
    const meData = await meRes.json();
    if (meData.user?.email !== testEmail) throw new Error("Email mismatch in /api/auth/me");
    console.log("✓ /api/auth/me OK");

    // 3. Profile API (GET & PATCH telegramUserId)
    console.log("3. Test /api/profile GET & PATCH...");
    const profPatchRes = await fetch(`${BASE_URL}/api/profile`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ name: "Updated Smoke Name", telegramUserId: "998877665" }),
    });
    if (profPatchRes.status !== 200) throw new Error(`Profile PATCH failed: ${profPatchRes.status}`);
    const profPatchData = await profPatchRes.json();
    if (profPatchData.user?.telegramUserId !== "998877665") throw new Error("telegramUserId not updated");

    const profGetRes = await fetch(`${BASE_URL}/api/profile`, { headers: { Cookie: cookie } });
    const profGetData = await profGetRes.json();
    if (profGetData.user?.telegramUserId !== "998877665") throw new Error("telegramUserId not returned in GET");
    console.log("✓ Profile API OK");

    // 4. Prayer API
    console.log("4. Test /api/prayer live & cached...");
    const prayerRes = await fetch(
      `${BASE_URL}/api/prayer?regionCode=TASHKENT_CITY&cityCode=tashkent&methodId=3&school=0`,
      { headers: { Cookie: cookie } }
    );
    if (prayerRes.status !== 200) throw new Error(`Prayer GET failed: ${prayerRes.status}`);
    const prayerData = await prayerRes.json();
    if (!prayerData.timings?.fajr || !prayerData.timings?.dhuhr) {
      throw new Error(`Incomplete timings: ${JSON.stringify(prayerData)}`);
    }
    console.log(`✓ Prayer live timings OK: Fajr=${prayerData.timings.fajr}, Dhuhr=${prayerData.timings.dhuhr}, Source=${prayerData.source}`);

    // Prayer 2nd call should hit DB cache
    const prayerCacheRes = await fetch(
      `${BASE_URL}/api/prayer?regionCode=TASHKENT_CITY&cityCode=tashkent&methodId=3&school=0`,
      { headers: { Cookie: cookie } }
    );
    const prayerCacheData = await prayerCacheRes.json();
    if (!prayerCacheData.cached) throw new Error("Second prayer call was not cached!");
    console.log("✓ Prayer cache hit OK");

    // 5. Prayer Overrides
    console.log("5. Test /api/prayer/overrides...");
    const overridePatch = await fetch(`${BASE_URL}/api/prayer/overrides`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ prayer: "DHUHR", offsetMin: 5 }),
    });
    if (overridePatch.status !== 200) throw new Error(`Override PATCH failed: ${overridePatch.status}`);

    const overrideGet = await fetch(`${BASE_URL}/api/prayer/overrides`, { headers: { Cookie: cookie } });
    const overrideGetData = await overrideGet.json();
    const dhuhrOverride = overrideGetData.overrides?.find((o) => o.prayer === "DHUHR");
    if (dhuhrOverride?.offsetMin !== 5) throw new Error("Dhuhr override offset mismatch");
    console.log("✓ Prayer overrides OK");

    // 6. Prayer Logs
    console.log("6. Test /api/prayer/logs...");
    const logPost = await fetch(`${BASE_URL}/api/prayer/logs`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ date: "2026-11-08", prayer: "FAJR", status: "ON_TIME" }),
    });
    if (logPost.status !== 201) throw new Error(`Prayer log POST failed: ${logPost.status}`);

    const logGet = await fetch(`${BASE_URL}/api/prayer/logs?from=2026-11-01&to=2026-11-30`, {
      headers: { Cookie: cookie },
    });
    const logGetData = await logGet.json();
    if (!logGetData.logs?.some((l) => l.prayer === "FAJR" && l.status === "ON_TIME")) {
      throw new Error("Logged prayer not found in GET /api/prayer/logs");
    }
    console.log("✓ Prayer logs OK");

    // 7. Reviews API
    console.log("7. Test /api/reviews...");
    const reviewGet = await fetch(`${BASE_URL}/api/reviews?year=2026&month=11`, {
      headers: { Cookie: cookie },
    });
    if (reviewGet.status !== 200) throw new Error(`Review GET failed: ${reviewGet.status}`);
    const reviewGetData = await reviewGet.json();
    const reviewId = reviewGetData.review?.id;
    if (!reviewId) throw new Error("No review returned");

    const reviewPatch = await fetch(`${BASE_URL}/api/reviews/${reviewId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({
        achievements: "Completed full Personal OS build",
        reflection: "Productive month!",
      }),
    });
    if (reviewPatch.status !== 200) throw new Error(`Review PATCH failed: ${reviewPatch.status}`);
    console.log("✓ Reviews API OK");

    // 8. Export API
    console.log("8. Test /api/export...");
    const exportRes = await fetch(`${BASE_URL}/api/export`, { headers: { Cookie: cookie } });
    if (exportRes.status !== 200) throw new Error(`Export GET failed: ${exportRes.status}`);
    const backupJson = await exportRes.json();
    if (!backupJson.version || !backupJson.user || !Array.isArray(backupJson.prayerLogs)) {
      throw new Error("Invalid backup JSON structure");
    }
    console.log(`✓ Export OK (version: ${backupJson.version}, user: ${backupJson.user.email})`);

    // 9. Import API
    console.log("9. Test /api/import...");
    const importRes = await fetch(`${BASE_URL}/api/import`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify(backupJson),
    });
    if (importRes.status !== 200) throw new Error(`Import POST failed: ${importRes.status}`);
    const importData = await importRes.json();
    if (!importData.success) throw new Error("Import failed according to response");
    console.log("✓ Import OK:", JSON.stringify(importData.counts));

    // 10. Check UI Pages return 200
    console.log("10. Check HTML Pages...");
    const pages = [
      "/dashboard",
      "/planner",
      "/notes",
      "/finance",
      "/analytics",
      "/prayers",
      "/reviews",
      "/settings",
    ];
    for (const p of pages) {
      const pageRes = await fetch(`${BASE_URL}${p}`, { headers: { Cookie: cookie } });
      if (pageRes.status !== 200) throw new Error(`Page ${p} returned ${pageRes.status}`);
      console.log(`  ✓ Page ${p} -> 200 OK`);
    }

    console.log("\n===========================================");
    console.log("ALL PRODUCTION SMOKE CHECKS PASSED (10/10)!");
    console.log("===========================================\n");
  } finally {
    // Cleanup smoke user from database
    console.log("Cleaning up smoke user...");
    try {
      const { PrismaClient } = await import("../../packages/db/src/generated/prisma/index.js");
      const prisma = new PrismaClient();
      await prisma.user.deleteMany({
        where: { email: { startsWith: "smoke_full_" } },
      });
      await prisma.$disconnect();
      console.log("✓ Cleaned up smoke test user.");
    } catch (e) {
      console.warn("Cleanup warning:", e.message);
    }

    server.kill();
  }
}

run().catch((err) => {
  console.error("SMOKE TEST FAILED:", err);
  process.exit(1);
});
