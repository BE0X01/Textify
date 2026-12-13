import { ViewPlugin, type EditorView, type ViewUpdate } from "@codemirror/view";

type KeySound = "key" | "tab" | "enter" | "backspace";

const profiles = {
    key:       { length: 0.030, frequency: 1080, decay: 0.0050, click: 0.49, gain: 0.20 },
    tab:       { length: 0.038, frequency: 800, decay: 0.0065, click: 0.35, gain: 0.18 },
    enter:     { length: 0.047, frequency: 620, decay: 0.0090, click: 0.44, gain: 0.26 },
    backspace: { length: 0.034, frequency: 1400, decay: 0.0047, click: 0.59, gain: 0.22 },
};

let audio: AudioContext | undefined;
const samples = new Map<KeySound, AudioBuffer[]>();

function keySound(event: KeyboardEvent): KeySound {
    switch (event.code || event.key) {
        case "Tab": return "tab";
        case "Enter": case "NumpadEnter": return "enter";
        case "Backspace": return "backspace";
        default: return "key";
    }
}

function isLanguageKey(event: KeyboardEvent) {
    return /^(?:HangulMode|HanjaMode|Lang[1-5]|Convert|NonConvert)$/.test(event.key) ||
        /^(?:Lang[1-5]|Convert|NonConvert)$/.test(event.code);
}

function makeSample(context: AudioContext, kind: KeySound, variation: number): AudioBuffer {
    const profile = profiles[kind];
    const rate = context.sampleRate;
    const buffer = context.createBuffer(1, Math.ceil(profile.length * rate), rate);
    const wave = buffer.getChannelData(0);
    const tone = 2 * Math.PI * profile.frequency * (1 + (variation - 1) * 0.02);
    let lowNoise = 0;
    for (let index = 0; index < wave.length; index++) {
        const time = index / rate;
        const noise = Math.random() * 2 - 1;
        lowNoise += (noise - lowNoise) * 0.26;
        const body = (0.52 * Math.sin(tone * time) + 0.10 * Math.sin(2.15 * tone * time)) *
            Math.exp(-time / profile.decay);
        const click = (noise - lowNoise) * profile.click * Math.exp(-time / 0.0015);
        const attack = Math.min(1, time / 0.00032);
        const release = Math.min(1, (wave.length - index - 1) / (rate * 0.003));
        wave[index] = profile.gain * (body + click) * attack * release;
    }
    return buffer;
}

export function playTypingSound(kind: KeySound) {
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

export function typingSounds(enabled: () => boolean) {
    return ViewPlugin.fromClass(class {
        private lastKeyDown = -Infinity;
        private languageKeyPressed = false;

        constructor(private readonly view: EditorView) {
            // Capture before CodeMirror handles shortcuts or IME composition.
            view.contentDOM.addEventListener("keydown", this.keyDown, true);
            view.contentDOM.addEventListener("keyup", this.keyUp, true);
        }

        private keyDown = (event: KeyboardEvent) => {
            if (!enabled() || !event.isTrusted || event.target !== this.view.contentDOM) return;
            this.languageKeyPressed = isLanguageKey(event);
            this.lastKeyDown = performance.now();
            playTypingSound(keySound(event));
        };

        private keyUp = (event: KeyboardEvent) => {
            if (!event.isTrusted || !isLanguageKey(event)) return;
            // Some Windows IMEs expose a language switch only as a key release.
            if (enabled() && !this.languageKeyPressed && performance.now() - this.lastKeyDown > 55) {
                playTypingSound("key");
            }
            this.languageKeyPressed = false;
        };

        update(update: ViewUpdate) {
            if (update.focusChanged && !update.view.hasFocus) {
                this.languageKeyPressed = false;
                this.lastKeyDown = -Infinity;
            }
            if (!enabled() || !update.view.hasFocus || !update.docChanged ||
                performance.now() - this.lastKeyDown < 55) return;
            if (update.transactions.some(transaction => transaction.docChanged && transaction.isUserEvent("input.type"))) {
                playTypingSound("key");
            }
        }

        destroy() {
            this.view.contentDOM.removeEventListener("keydown", this.keyDown, true);
            this.view.contentDOM.removeEventListener("keyup", this.keyUp, true);
        }
    });
}
