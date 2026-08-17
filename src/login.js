const axios = require("axios");
const { wrapper } = require("axios-cookiejar-support");
const { CookieJar } = require("tough-cookie");
const qs = require("qs");

async function login() {
    const jar = new CookieJar();

    const client = wrapper(axios.create({
        baseURL: "https://v-class.gunadarma.ac.id",
        jar,
        withCredentials: true,
        maxRedirects: 10, // biarkan axios yang urus redirect chain
        headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7",
            "Connection": "keep-alive"
        }
    }));

    try {
        console.log("🔐 Mengambil token login...");
        const loginPage = await client.get("/login/index.php");
        const token = loginPage.data.match(/name="logintoken" value="(.*?)"/)?.[1] || "";

        console.log("📡 Mengirim data autentikasi...");
        await client.post(
            "/login/index.php",
            qs.stringify({
                username: process.env.VCLASS_USERNAME,
                password: process.env.VCLASS_PASSWORD,
                logintoken: token
            }),
            {
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded",
                    "Origin": "https://v-class.gunadarma.ac.id",
                    "Referer": "https://v-class.gunadarma.ac.id/login/index.php"
                }
            }
        );

        // Cek cookie yang tersimpan
        const cookies = await jar.getCookies("https://v-class.gunadarma.ac.id");
        console.log("🍪 Cookies:", cookies.map(c => `${c.key}=${c.value.slice(0, 10)}...`));

        const hasSession = cookies.some(c => c.key.toLowerCase().includes("moodlesession"));
        if (!hasSession) {
            console.log("❌ LOGIN GAGAL: MoodleSession tidak pernah tersimpan. Cek username/password/logintoken.");
            return null;
        }

        const finalCheck = await client.get("/my/index.php");
        if (finalCheck.data.includes('id="login"') || finalCheck.data.includes('name="username"')) {
            console.log("❌ LOGIN GAGAL: Session ada tapi ditolak Moodle saat akses dashboard.");
            return null;
        }

        console.log("✅ LOGIN BERHASIL & SESSION VALID");
        return client;

    } catch (error) {
        console.log("❌ ERROR DI PROSES LOGIN:", error.message);
        return null;
    }
}

module.exports = login;
