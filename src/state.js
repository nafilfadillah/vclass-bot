const fs = require("fs");
const path = require("path");

const STATE_FILE = path.join(__dirname, "..", "data", "last-tasks.json");

function ensureDataFolder() {
    const dir = path.dirname(STATE_FILE);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
}

function loadPreviousTasks() {
    ensureDataFolder();
    if (!fs.existsSync(STATE_FILE)) return [];
    try {
        const raw = fs.readFileSync(STATE_FILE, "utf-8");
        return JSON.parse(raw);
    } catch (e) {
        console.log("⚠️ Gagal baca state lama, mulai dari kosong.");
        return [];
    }
}

function saveTasks(tasks) {
    ensureDataFolder();
    fs.writeFileSync(STATE_FILE, JSON.stringify(tasks, null, 2), "utf-8");
}

function getTaskKey(t) {
    return t.moodle_id;
}

function findNewTasks(currentTasks, previousTasks) {
    const prevKeys = new Set(previousTasks.map(getTaskKey));
    return currentTasks.filter(t => !prevKeys.has(getTaskKey(t)));
}

// Gabungkan data lama (yang sudah ada deadline_text/deadline_date/reminded)
// dengan tugas baru (yang belum ada infonya)
function mergeTasks(currentTasks, previousTasks, newTasksWithDeadline) {
    const prevMap = new Map(previousTasks.map(t => [t.moodle_id, t]));
    const newMap = new Map(newTasksWithDeadline.map(t => [t.moodle_id, t]));

    return currentTasks.map(t => {
        if (newMap.has(t.moodle_id)) {
            return newMap.get(t.moodle_id); // tugas baru, sudah ada deadline
        }
        if (prevMap.has(t.moodle_id)) {
            return prevMap.get(t.moodle_id); // tugas lama, pakai data lama (termasuk reminded)
        }
        return t; // fallback (seharusnya tidak terjadi)
    });
}

module.exports = {
    loadPreviousTasks,
    saveTasks,
    findNewTasks,
    mergeTasks,
    getTaskKey
};
