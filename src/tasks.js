const { getDeadlineInfo } = require("./deadline");

function decodeEntities(str) {
    return str
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#039;/g, "'")
        .replace(/&nbsp;/g, " ");
}

async function getTasks(client, courses) {
    console.log("\n📌 MENGAMBIL TUGAS (DEEP MODE)...\n");

    const allTasks = [];

    for (const course of courses) {
        try {
            if (!course.id) continue;

            const res = await client.get(`/course/view.php?id=${course.id}`);
            const html = res.data;

            const matches = [...html.matchAll(/mod\/(assign|quiz)\/view\.php\?id=(\d+)[^>]*>(.*?)<\/a>/g)];

            if (matches.length === 0) {
                console.log(`⚠️ Tidak ada tugas di matkul: ${course.mata_kuliah}`);
                continue;
            }

            matches.forEach(m => {
                const type = m[1] === "assign" ? "Assignment" : "Quiz";
                const moodleId = m[2];
                const title = decodeEntities(
                    m[3].replace(/<[^>]*>/g, '').trim()
                );

                allTasks.push({
                    course: course.mata_kuliah,
                    kelas: course.kelas,
                    type: type,
                    title: title,
                    moodle_id: moodleId
                });
            });

        } catch (err) {
            console.log(`❌ ERROR SAAT AKSES COURSE: ${course.mata_kuliah}`);
        }
    }

    const seen = new Set();
    const cleanTasks = [];

    for (const t of allTasks) {
        if (!seen.has(t.moodle_id)) {
            seen.add(t.moodle_id);
            cleanTasks.push(t);
        }
    }

    console.log(`📊 TOTAL TUGAS DITEMUKAN: ${cleanTasks.length}`);
    return cleanTasks;
}

async function enrichWithDeadline(client, tasks) {
    console.log(`\n⏰ Mengambil info deadline untuk ${tasks.length} tugas...\n`);

    for (const t of tasks) {
        const info = await getDeadlineInfo(client, t.type, t.moodle_id);
        t.deadline_text = info.deadline_text;
        t.deadline_date = info.deadline_date;
        t.opens_text = info.opens_text;
        t.opens_date = info.opens_date;
        t.reminded = false;
        t.opened_notified = false;

        if (info.deadline_text) {
            console.log(`   ⏰ ${t.title} → ${info.deadline_text}`);
        } else {
            console.log(`   ⚠️ ${t.title} → deadline tidak terdeteksi`);
        }
    }

    return tasks;
}
function formatNewTasksForWA(newTasks) {
    if (newTasks.length === 0) return null;

    let msg = `🤖 _Pesan otomatis dari bot V-Class_\n\n🆕 *TUGAS BARU DI V-CLASS* (${newTasks.length})\n\n`;
    let lastCourse = "";

    newTasks.forEach((t) => {
        if (t.course !== lastCourse) {
            msg += `\n*${t.course}*\n`;
            lastCourse = t.course;
        }
        const icon = t.type === "Assignment" ? "📝" : "❓";
        msg += `${icon} ${t.title}\n   ⏰ Deadline: ${t.deadline_text || "Tidak ditentukan"}\n`;
    });

    return msg;
}

function formatRemindersForWA(reminderTasks) {
    if (reminderTasks.length === 0) return null;

    let msg = `🤖 _Pesan otomatis dari bot V-Class_\n\n⏰ *PENGINGAT: DEADLINE BESOK!* (${reminderTasks.length})\n\n`;
    let lastCourse = "";

    reminderTasks.forEach((t) => {
        if (t.course !== lastCourse) {
            msg += `\n*${t.course}*\n`;
            lastCourse = t.course;
        }
        const icon = t.type === "Assignment" ? "📝" : "❓";
        msg += `${icon} ${t.title}\n   ⏰ ${t.deadline_text}\n`;
    });

    return msg;
}

function formatOpenedForWA(openedTasks) {
    if (openedTasks.length === 0) return null;

    let msg = `🤖 _Pesan otomatis dari bot V-Class_\n\n🔓 *KUIS SUDAH BISA DIKERJAKAN* (${openedTasks.length})\n\n`;
    let lastCourse = "";

    openedTasks.forEach((t) => {
        if (t.course !== lastCourse) {
            msg += `\n*${t.course}*\n`;
            lastCourse = t.course;
        }
        msg += `❓ ${t.title}\n   ⏰ Deadline: ${t.deadline_text || "Tidak ditentukan"}\n`;
    });

    return msg;
}

module.exports = getTasks;
module.exports.enrichWithDeadline = enrichWithDeadline;
module.exports.formatNewTasksForWA = formatNewTasksForWA;
module.exports.formatRemindersForWA = formatRemindersForWA;
module.exports.formatOpenedForWA = formatOpenedForWA;
