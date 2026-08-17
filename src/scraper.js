const qs = require("qs");

function decodeEntities(str) {
    return str
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#039;/g, "'")
        .replace(/&nbsp;/g, " ");
}

async function getCourses(client) {
    console.log("📊 Memulai sinkronisasi data course...");
    const coursesMap = new Map();

    try {
        let currentUrl = "/my/index.php";
        let res = await client.get(currentUrl);
        let html = res.data;

        // ===== JINAKKAN HALAMAN REDIRECT DENGAN REFERER KUAT =====
        let redirectCount = 0;
        while ((html.includes("Redirect") || html.includes("automatically redirect")) && redirectCount < 3) {
            console.log("🔄 Scraper mendeteksi halaman redirect Moodle, mencoba melompat...");

            const redirectUrlMatch = html.match(/href="([^"]+)"/);
            if (redirectUrlMatch && redirectUrlMatch[1]) {
                let nextUrl = redirectUrlMatch[1].replace(/&amp;/g, "&");

                if (!nextUrl.startsWith("http")) {
                    nextUrl = nextUrl.startsWith("/") ? nextUrl : "/" + nextUrl;
                }

                console.log(`➡️ Melompat ke: ${nextUrl}`);

                res = await client.get(nextUrl, {
                    headers: {
                        "Referer": currentUrl.startsWith("http") ? currentUrl : `https://v-class.gunadarma.ac.id${currentUrl}`
                    }
                });

                html = res.data;
                currentUrl = nextUrl;
            } else {
                break;
            }
            redirectCount++;
        }

        // Jika setelah redirect ternyata malah mental ke halaman login lagi
        if (html.includes('id="login"') || html.includes('name="username"')) {
            console.log("❌ Session terputus di tengah jalan saat proses redirect.");
            return [];
        }

        // 2. REGEX UNIVERSAL UNTUK AMBIL ID & NAMA MATKUL
        const courseRegex = /href="[^"]*?course\/view\.php\?id=(\d+)"[^>]*>([\s\S]*?)<\/a>/g;
        let match;

        while ((match = courseRegex.exec(html)) !== null) {
            const id = match[1];
            const name = decodeEntities(
                match[2].replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim()
            );

            if (name && name.length > 3 && !["Dashboard", "Home", "Site home", "Profil", "Log in", "Continue"].includes(name)) {
                if (!coursesMap.has(id)) {
                    coursesMap.set(id, {
                        id: parseInt(id),
                        mata_kuliah: name,
                        kelas: "Reguler"
                    });
                }
            }
        }

        // 3. FALLBACK VIA AJAX API
        if (coursesMap.size === 0) {
            console.log("⚠️ Tampilan HTML utama tidak memiliki link course langsung. Mencoba memicu AJAX API...");
            const sesskeyMatch = html.match(/"sesskey":"([^"]+)"/) || html.match(/sesskey=([^"&]+)/);
            const sesskey = sesskeyMatch ? sesskeyMatch[1] : null;

            if (sesskey) {
                const ajaxRes = await client.post(
                    `/lib/ajax/service.php?sesskey=${sesskey}`,
                    [{
                        index: 0,
                        methodname: "core_course_get_enrolled_courses_by_timeline_classification",
                        args: { offset: 0, limit: 0, classification: "all" }
                    }],
                    {
                        headers: {
                            "Content-Type": "application/json",
                            "X-Requested-With": "XMLHttpRequest"
                        }
                    }
                );

                const rawCourses = ajaxRes.data?.[0]?.data?.courses || [];
                rawCourses.forEach(c => {
                    const id = String(c.id);
                    if (!coursesMap.has(id)) {
                        coursesMap.set(id, {
                            id: c.id,
                            mata_kuliah: decodeEntities(c.fullname || c.shortname),
                            kelas: c.shortname || "Reguler"
                        });
                    }
                });
            }
        }

        const finalCourses = Array.from(coursesMap.values());
        if (finalCourses.length === 0) {
            console.log("❌ Scraper gagal membaca course dari halaman aktif.");
        }

        return finalCourses;

    } catch (err) {
        console.log("❌ SCRAPER ERROR INTERN:", err.message);
        return [];
    }
}

module.exports = getCourses;
