require("dotenv").config();
const fs = require("fs");
const path = require("path");

const login = require("./login");
const getCourses = require("./scraper");
const getTasks = require("./tasks");
const { enrichWithDeadline, formatNewTasksForWA, formatRemindersForWA, formatOpenedForWA } = require("./tasks");
const { connectWA, waitUntilReady, sendToGroup } = require("./wa");
const { loadPreviousTasks, saveTasks, findNewTasks, mergeTasks } = require("./state");
const { isDeadlineTomorrow, isOpenNowOrToday } = require("./deadline");

const WA_GROUP_ID = process.env.WA_GROUP_ID;
const STATE_FILE = path.join(__dirname, "..", "data", "last-tasks.json");

async function main() {
    const client = await login();
    if (!client) {
        console.log("❌ Berhenti karena login gagal.");
        return;
    }

    const courses = await getCourses(client);
    console.log("\n📚 Course ditemukan:", courses.length);

    if (courses.length === 0) {
        console.log("❌ Tidak ada course, berhenti sebelum ambil tugas.");
        return;
    }

    const tasks = await getTasks(client, courses);
    const isFirstRun = !fs.existsSync(STATE_FILE);
    const previousTasks = loadPreviousTasks();
    const newTasks = findNewTasks(tasks, previousTasks);

    console.log(`\n🆕 Tugas baru ditemukan: ${newTasks.length}`);
    newTasks.forEach(t => console.log(`   + ${t.title} (${t.course})`));

    const newTasksWithDeadline = newTasks.length > 0
        ? await enrichWithDeadline(client, newTasks)
        : [];

    const mergedTasks = mergeTasks(tasks, previousTasks, newTasksWithDeadline);
    saveTasks(mergedTasks);

    if (isFirstRun) {
        console.log("\n🌱 Ini run pertama. Baseline tersimpan tanpa kirim notifikasi.");
        return;
    }

    let waConnected = false;

    // ===== NOTIF TUGAS BARU =====
    if (newTasks.length > 0 && WA_GROUP_ID) {
        console.log("\n📲 Menghubungkan ke WhatsApp...");
        await connectWA();
        await waitUntilReady();
        waConnected = true;

        const message = formatNewTasksForWA(newTasksWithDeadline);
        await sendToGroup(WA_GROUP_ID, message);
        console.log("✅ Notifikasi tugas baru terkirim ke grup WA!");
    } else if (newTasks.length === 0) {
        console.log("✅ Tidak ada tugas baru.");
    }

    // ===== NOTIF QUIZ YANG BARU "OPENS" =====
    const justOpened = mergedTasks.filter(t =>
        !t.opened_notified && isOpenNowOrToday(t.opens_date)
    );

    if (justOpened.length > 0) {
        console.log(`\n🔓 Quiz yang sudah bisa dikerjakan: ${justOpened.length}`);
        justOpened.forEach(t => console.log(`   ! ${t.title}`));

        if (WA_GROUP_ID) {
            if (!waConnected) {
                console.log("\n📲 Menghubungkan ke WhatsApp...");
                await connectWA();
                await waitUntilReady();
                waConnected = true;
            }

            const openedMsg = formatOpenedForWA(justOpened);
            await sendToGroup(WA_GROUP_ID, openedMsg);
            console.log("✅ Notifikasi quiz terbuka terkirim ke grup WA!");

            justOpened.forEach(t => { t.opened_notified = true; });
            saveTasks(mergedTasks);
        }
    }

    // ===== REMINDER H-1 =====
    const dueTomorrow = mergedTasks.filter(t =>
        !t.reminded && isDeadlineTomorrow(t.deadline_date)
    );

    if (dueTomorrow.length > 0) {
        console.log(`\n⏰ Tugas dengan deadline besok: ${dueTomorrow.length}`);
        dueTomorrow.forEach(t => console.log(`   ! ${t.title} (${t.deadline_text})`));

        if (WA_GROUP_ID) {
            if (!waConnected) {
                console.log("\n📲 Menghubungkan ke WhatsApp...");
                await connectWA();
                await waitUntilReady();
                waConnected = true;
            }

            const reminderMsg = formatRemindersForWA(dueTomorrow);
            await sendToGroup(WA_GROUP_ID, reminderMsg);
            console.log("✅ Reminder deadline terkirim ke grup WA!");

            dueTomorrow.forEach(t => { t.reminded = true; });
            saveTasks(mergedTasks);
        }
    } else {
        console.log("✅ Tidak ada deadline besok.");
    }

    if (waConnected) process.exit(0);
}

main();
