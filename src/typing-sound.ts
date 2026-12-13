import type { EditorView } from "@codemirror/view";
import recording from "./hayyoth-keyboard.ogg";

type KeySound = "key" | "special" | "space";

// The Mechvibes pack specifies these boundaries in the original 48 kHz recording.
const slices: Record<KeySound, readonly [number, number]> = {
    key: [0, 8960],
    space: [17198, 25286],
    special: [25286, 33656],
};
const specialKeys = new Set([
    "Tab", "CapsLock", "Shift", "ShiftLeft", "ShiftRight", "Control", "ControlLeft",
    "ControlRight", "Alt", "AltGraph", "AltLeft", "AltRight", "Meta", "MetaLeft",
    "MetaRight", "Enter", "NumpadEnter", "Backspace", "Delete", "Escape", "ContextMenu",
]);

let audio: AudioContext | undefined;
let output: DynamicsCompressorNode;
let samples: Promise<Record<KeySound, AudioBuffer>> | undefined;

function keySound(event: KeyboardEvent): KeySound {
    if (event.code === "Space" || event.key === " ") return "space";
    return specialKeys.has(event.code) || specialKeys.has(event.key) || isLanguageKey(event)
        ? "special" : "key";
}

function isLanguageKey(event: KeyboardEvent) {
    return /^(?:HangulMode|HanjaMode|Lang[1-5]|Convert|NonConvert)$/.test(event.key) ||
        /^(?:Lang[1-5]|Convert|NonConvert)$/.test(event.code);
}

function sliceRecording(context: AudioContext, decoded: AudioBuffer, kind: KeySound) {
    const [start, end] = slices[kind].map(frame => Math.round(frame * decoded.sampleRate / 48000));
    const clip = context.createBuffer(decoded.numberOfChannels, Math.min(end, decoded.length) - start, decoded.sampleRate);
    for (let channel = 0; channel < clip.numberOfChannels; channel++) {
        clip.copyToChannel(decoded.getChannelData(channel).subarray(start, end), channel);
    }
    return clip;
}

function getAudioContext() {
    if (!audio) {
        audio = new AudioContext();
        output = audio.createDynamicsCompressor();
        output.threshold.value = -1;
        output.knee.value = 0;
        output.ratio.value = 20;
        output.attack.value = 0.001;
        output.release.value = 0.04;
        output.connect(audio.destination);
    }
    return audio;
}

export function bindTypingSounds(view: EditorView, volume: () => number) {
    const editor = view.contentDOM;
    const textKeys = new Set<string>();
    let lastKeyDown = -Infinity;
    let languageKeyPressed = false;

    // Capture before CodeMirror handles shortcuts or IME composition.
    editor.addEventListener("keydown", event => {
        if (!event.isTrusted || event.target !== editor) return;
        lastKeyDown = performance.now();
        if (event.key.length === 1 || event.isComposing ||
            ["Process", "Unidentified", "Dead"].includes(event.key)) {
            textKeys.add(event.code || event.key);
        }
        if (event.repeat) return;
        languageKeyPressed = isLanguageKey(event);
        playTypingSound(keySound(event), volume());
    }, true);

    editor.addEventListener("keyup", event => {
        if (!event.isTrusted) return;
        textKeys.delete(event.code || event.key);
        if (!isLanguageKey(event)) return;
        // Some Windows IMEs expose a language switch only as a key release.
        if (!languageKeyPressed && performance.now() - lastKeyDown > 55) {
            playTypingSound("special", volume());
        }
        languageKeyPressed = false;
    }, true);

    editor.addEventListener("input", event => {
        if (!(event instanceof InputEvent) || !event.isTrusted || event.target !== editor || !event.data || textKeys.size ||
            (event.inputType !== "insertText" && event.inputType !== "insertCompositionText") ||
            performance.now() - lastKeyDown < 55) return;
        playTypingSound(/^ +$/.test(event.data) ? "space" : "key", volume());
    }, true);

    editor.addEventListener("blur", () => {
        textKeys.clear();
        languageKeyPressed = false;
        lastKeyDown = -Infinity;
    });
}

export function playTypingSound(kind: KeySound, volume: number) {
    if (!Number.isFinite(volume) || volume <= 0) return;
    void (async () => {
        const context = getAudioContext();
        const ready = context.state === "running" ? Promise.resolve() : context.resume();
        samples ??= context.decodeAudioData(recording.slice().buffer).then(decoded => ({
            key: sliceRecording(context, decoded, "key"),
            special: sliceRecording(context, decoded, "special"),
            space: sliceRecording(context, decoded, "space"),
        }));
        const [clips] = await Promise.all([samples, ready]);
        const source = context.createBufferSource();
        const gain = context.createGain();
        source.buffer = clips[kind];
        gain.gain.value = Math.min(volume, 150) / 100;
        source.connect(gain);
        gain.connect(output);
        source.onended = () => {
            source.disconnect();
            gain.disconnect();
        };
        source.start();
    })().catch(() => {
        // Audio output can be unavailable while the editor remains usable.
    });
}
