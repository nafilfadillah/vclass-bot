const MONTHS_EN = {
    january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
    july: 6, august: 7, september: 8, october: 9, november: 10, december: 11
};

const MONTHS_ID = {
    januari: 0, februari: 1, maret: 2, april: 3, mei: 4, juni: 5,
    juli: 6, agustus: 7, september: 8, oktober: 9, november: 10, desember: 11
};

function parseDate(text) {
    if (!text) return null;

    let regex = /(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4}),?\s*(\d{1,2}):(\d{2})\s*(AM|PM)?/i;
    let match = text.match(regex);
    if (match) {
        const day = parseInt(match[1]);
        const month = MONTHS_EN[match[2].toLowerCase()];
        const year = parseInt(match[3]);
        let hour = parseInt(match[4]);
        const minute = parseInt(match[5]);
        const ampm = match[6];
        if (ampm) {
            if (ampm.toUpperCase() === "PM" && hour !== 12) hour += 12;
            if (ampm.toUpperCase() === "AM" && hour === 12) hour = 0;
        }
        return new Date(year, month, day, hour, minute);
    }

    regex = /(\d{1,2})\s+(Januari|Februari|Maret|April|Mei|Juni|Juli|Agustus|September|Oktober|November|Desember)\s+(\d{4})(?:,?\s+(\d{1,2}):(\d{2}))?/i;
    match = text.match(regex);
    if (match) {
        const day = parseInt(match[1]);
        const month = MONTHS_ID[match[2].toLowerCase()];
        const year = parseInt(match[3]);
        const hour = match[4] ? parseInt(match[4]) : 23;
        const minute = match[5] ? parseInt(match[5]) : 59;
        return new Date(year, month, day, hour, minute);
    }

    return null;
}

async function getDeadlineInfo(client, type, moodleId) {
    try {
        const path = type === "Assignment"
            ? `/mod/assign/view.php?id=${moodleId}`
            : `/mod/quiz/view.php?id=${moodleId}`;

        const res = await client.get(path);
        const html = res.data;

        let deadlineText = null;
        let opensText = null;

        if (type === "Assignment") {
            const match = html.match(/Due date<\/th>\s*<td[^>]*>([^<]+)<\/td>/i);
            if (match) deadlineText = match[1].trim();
        } else {
            // Deadline (closes) - format tabel
            let match = html.match(/(Closes|Close date)<\/th>\s*<td[^>]*>([^<]+)<\/td>/i);
            if (match) {
                deadlineText = match[2].trim();
            } else {
                // Format kalimat, handle "will close on" (belum lewat) dan "closed on" (sudah lewat)
                match = html.match(/This quiz (?:will close on|closed on) ([^.<\n]+)/i);
                if (match) deadlineText = match[1].trim();
            }

            // Opens (kapan mulai bisa diakses)
            match = html.match(/This quiz opened at ([^.<\n]+)/i);
            if (match) {
                opensText = match[1].trim();
            } else {
                match = html.match(/will not be available until ([^.<\n]+)/i);
                if (match) opensText = match[1].trim();
            }
        }

        const parsedDeadline = parseDate(deadlineText);
        const parsedOpens = parseDate(opensText);

        return {
            deadline_text: deadlineText,
            deadline_date: parsedDeadline ? parsedDeadline.toISOString() : null,
            opens_text: opensText,
            opens_date: parsedOpens ? parsedOpens.toISOString() : null
        };

    } catch (err) {
        return { deadline_text: null, deadline_date: null, opens_text: null, opens_date: null };
    }
}

function isDeadlineTomorrow(deadlineDateIso) {
    if (!deadlineDateIso) return false;
    const deadline = new Date(deadlineDateIso);
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return (
        deadline.getFullYear() === tomorrow.getFullYear() &&
        deadline.getMonth() === tomorrow.getMonth() &&
        deadline.getDate() === tomorrow.getDate()
    );
}

function isOpenNowOrToday(opensDateIso) {
    if (!opensDateIso) return false;
    const opens = new Date(opensDateIso);
    const now = new Date();
    return opens <= now;
}

module.exports = { getDeadlineInfo, parseDate, isDeadlineTomorrow, isOpenNowOrToday };
