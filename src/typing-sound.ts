type KeySound = "letter" | "tab" | "enter" | "backspace";

const switches = {
    letter:    { length: 0.079, frequency: 330, decay: 0.016, click: 0.44, returnAt: 0.029 },
    tab:       { length: 0.093, frequency: 265, decay: 0.020, click: 0.34, returnAt: 0.034 },
    enter:     { length: 0.118, frequency: 188, decay: 0.027, click: 0.30, returnAt: 0.043 },
    backspace: { length: 0.088, frequency: 292, decay: 0.013, click: 0.55, returnAt: 0.025 },
};

let audio: AudioContext | undefined;
const samples = new Map<KeySound, AudioBuffer[]>();

function keySound(event: KeyboardEvent): KeySound | undefined {
    if (event.metaKey || ((event.ctrlKey || event.altKey) && !event.getModifierState("AltGraph"))) {
        return;
    }
    const key = event.key === "Process" ? event.code : event.key;
    switch (key) {
        case "Tab": return "tab";
        case "Enter": case "NumpadEnter": return "enter";
        case "Backspace": return "backspace";
    }
    if (event.key.length === 1) return "letter";
    if ((event.isComposing || event.key === "Process") &&
        /^(?:Key[A-Z]|Digit[0-9]|Numpad[0-9]|Space|Comma|Period|Slash|Semicolon|Quote|Backquote|Minus|Equal|BracketLeft|BracketRight|Backslash|IntlBackslash)$/.test(event.code)) {
        return "letter";
    }
}

function makeSample(context: AudioContext, kind: KeySound, variation: number): AudioBuffer {
    const profile = switches[kind];
    const rate = context.sampleRate;
    const buffer = context.createBuffer(1, Math.ceil(profile.length * rate), rate);
    const wave = buffer.getChannelData(0);
    const tone = 2 * Math.PI * profile.frequency * (1 + (variation - 1) * 0.04);
    let filteredNoise = 0;
    for (let index = 0; index < wave.length; index++) {
        const time = index / rate;
        const noise = Math.random() * 2 - 1;
        filteredNoise += (noise - filteredNoise) * 0.16;
        const highNoise = noise - filteredNoise;
        const attack = Math.min(1, time / 0.0006);
        const impact = (0.42 * Math.sin(tone * time) + 0.18 * Math.sin(tone * 2.6 * time) +
            0.23 * filteredNoise) * Math.exp(-time / profile.decay);
        const click = highNoise * profile.click * Math.exp(-time / 0.004);
        const reboundTime = time - profile.returnAt;
        const rebound = reboundTime < 0 ? 0 :
            (0.17 * highNoise + 0.09 * Math.sin(tone * 1.5 * reboundTime)) *
            Math.min(1, reboundTime / 0.0005) * Math.exp(-reboundTime / 0.006);
        const fadeOut = Math.min(1, (wave.length - index - 1) / (rate * 0.008));
        wave[index] = 0.24 * (attack * (impact + click) + rebound) * fadeOut;
    }
    return buffer;
}

export function playTypingSound(event: KeyboardEvent) {
    const kind = keySound(event);
    if (!kind) return;

    try {
        const context = audio ??= new AudioContext();
        let variants = samples.get(kind);
        if (!variants) {
            variants = [0, 1, 2].map(variation => makeSample(context, kind, variation));
            samples.set(kind, variants);
        }
        const source = context.createBufferSource();
        source.buffer = variants[Math.floor(Math.random() * variants.length)];
        source.connect(context.destination);
        source.onended = () => source.disconnect();
        if (context.state === "running") source.start();
        else void context.resume().then(() => source.start()).catch(() => source.disconnect());
    } catch {
        // Audio output can be unavailable while the editor remains usable.
    }
}
