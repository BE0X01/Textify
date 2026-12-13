export function suggestedName(template: string, now = new Date()) {
    const pad = (value: number, length = 2) => String(value).padStart(length, "0");
    const tokens: Record<string, string> = {
        Y: pad(now.getFullYear(), 4),
        YY: pad(now.getFullYear() % 100),
        M: pad(now.getMonth() + 1),
        D: pad(now.getDate()),
        h: pad(now.getHours()),
        m: pad(now.getMinutes()),
        s: pad(now.getSeconds()),
        n: pad(Math.floor(now.getMilliseconds() / 10)),
    };
    const name = template
        .replace(/(YY|[YMDhmsn])%/g, (_, token) => tokens[token])
        .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_")
        .trim()
        .replace(/[. ]+$/, "");
    const base = (name || "Untitled").replace(/\.txt$/i, "").slice(0, 180);
    const reserved = /^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(base);
    return (reserved ? "_" : "") + (base || "Untitled") + ".txt";
}
