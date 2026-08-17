require("dotenv").config();
const login = require("./login");
const { loadPreviousTasks, saveTasks } = require("./state");
const { getDeadlineInfo } = require("./deadline");

(async () => {
    const client = await login();
    if (!client) {
        console.log("❌ Login gagal.");
        return;
    }

    const tasks = loadPreviousTasks();
    console.log(`⏰ Mengisi deadline untuk ${tasks.length} tugas lama...\n`);

    for (const t of tasks) {
        if (t.deadline_text) continue; // skip yang sudah ada
        const info = await getDeadlineInfo(client, t.type, t.moodle_id);
        t.deadline_text = info.deadline_text;
        t.deadline_date = info.deadline_date;
        t.reminded = false;

        console.log(`${info.deadline_text ? "⏰" : "⚠️"} ${t.title} → ${info.deadline_text || "tidak terdeteksi"}`);
    }

    saveTasks(tasks);
    console.log("\n✅ Backfill selesai, state tersimpan.");
    process.exit(0);
})();
