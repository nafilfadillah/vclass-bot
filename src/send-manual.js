require("dotenv").config();
const { connectWA, waitUntilReady, sendToGroup } = require("./wa");

const WA_GROUP_ID = process.env.WA_GROUP_ID;

// EDIT PESAN DI BAWAH SESUAI TUGAS YANG MAU DIKIRIM MANUAL
const message = `🆕 *TUGAS BARU DI V-CLASS*

*ATA 2025/2026 | 3-FIKTI | Terapan Teori Graf | TEAM TEACHING*
❓ Kuis M12 [kelas PAGI] Quiz
❓ Kuis M12 [kelas MALAM] Quiz`;

(async () => {
    if (!WA_GROUP_ID) {
        console.log("❌ WA_GROUP_ID belum diset di .env");
        return;
    }

    console.log("📲 Menghubungkan ke WhatsApp...");
    await connectWA();
    await waitUntilReady();

    await sendToGroup(WA_GROUP_ID, message);
    console.log("✅ Pesan manual terkirim ke grup!");
    process.exit(0);
})();
