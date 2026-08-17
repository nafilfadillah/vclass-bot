// src/get-groups.js
const { connectWA, waitUntilReady } = require("./wa");

(async () => {
    const sock = await connectWA();
    await waitUntilReady();

    const groups = await sock.groupFetchAllParticipating();
    console.log("\n📋 DAFTAR GRUP:\n");
    Object.values(groups).forEach(g => {
        console.log(`${g.subject}  →  ${g.id}`);
    });

    process.exit(0);
})();
