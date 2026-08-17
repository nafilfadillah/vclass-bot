// src/wa.js
const {
    default: makeWASocket,
    useMultiFileAuthState,
    DisconnectReason
} = require("@whiskeysockets/baileys");
const qrcode = require("qrcode-terminal");
const pino = require("pino");
const path = require("path");

let sock = null;
let isReady = false;

async function connectWA() {
    const { state, saveCreds } = await useMultiFileAuthState(
        path.join(__dirname, "..", "wa-session")
    );

    sock = makeWASocket({
        auth: state,
        logger: pino({ level: "silent" }), // biar log tidak berisik
        printQRInTerminal: false
    });

    sock.ev.on("creds.update", saveCreds);

    sock.ev.on("connection.update", (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
            console.log("\n📱 Scan QR ini pakai WhatsApp kamu (Linked Devices):\n");
            qrcode.generate(qr, { small: true });
        }

        if (connection === "close") {
            isReady = false;
            const shouldReconnect =
                lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
            console.log("⚠️ Koneksi WA terputus.", shouldReconnect ? "Mencoba reconnect..." : "Perlu scan ulang QR.");
            if (shouldReconnect) connectWA();
        } else if (connection === "open") {
            isReady = true;
            console.log("✅ WhatsApp terhubung!");
        }
    });

    return sock;
}

// Tunggu sampai koneksi siap (dipakai saat pertama kali connect)
function waitUntilReady(timeoutMs = 60000) {
    return new Promise((resolve, reject) => {
        const start = Date.now();
        const check = setInterval(() => {
            if (isReady) {
                clearInterval(check);
                resolve(true);
            } else if (Date.now() - start > timeoutMs) {
                clearInterval(check);
                reject(new Error("Timeout menunggu koneksi WhatsApp."));
            }
        }, 1000);
    });
}

async function sendToGroup(groupId, message) {
    if (!sock || !isReady) {
        throw new Error("WhatsApp belum terhubung.");
    }
    await sock.sendMessage(groupId, { text: message });
}

module.exports = { connectWA, waitUntilReady, sendToGroup };
