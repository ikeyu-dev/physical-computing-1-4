/** 調整用の仮値。時間は秒、位置はFigmaの1280×800座標。 */
export const DEFAULT_SETTINGS = {
    config: {
        greetSeconds: 1.6,
        absenceGrace: 0.6,
        retreatAfter: 10,
        sleepAfterAbsence: 30,
        drowsyAfterMax: 2,
        sleepAfterMax: 10,
        sleepMinimum: 4,
        rearmAbsence: 1.2,
        startleSpeed: 1100,
        startleHold: 0.1,
        startleRecovery: 2.5,
        strokeMinSpeed: 16,
        strokeMaxSpeed: 420,
        comfortPerSecond: 10,
        calmPerSecond: 0.8,
        comfortLoss: 12,
        absenceLossPerSecond: 3,
        peekEvery: 8,
        peekDuration: 2.4,
        peekReveal: 0.65,
        hintSeconds: 9,
        yawnDuration: 1.4,
        awakeBreathPeriod: 5.2,
        awakeBreathScale: 0.002,
        sleepBreathPeriod: 2.2,
        sleepBreathScale: 0.008,
    },
    head: { x: 640, y: 510, rx: 170, ry: 125 },
    near: { x: 640, y: 465, rx: 330, ry: 270 },
} as const;

type MutableNumbers<T> = { -readonly [K in keyof T]: number };
export type GameSettings = {
    config: MutableNumbers<typeof DEFAULT_SETTINGS.config>;
    head: MutableNumbers<typeof DEFAULT_SETTINGS.head>;
    near: MutableNumbers<typeof DEFAULT_SETTINGS.near>;
};

const SETTINGS_STORAGE_KEY = "komori-game-settings-v1";

export const CONFIG = {
    width: 1280,
    height: 800,
    ...DEFAULT_SETTINGS.config,
} as { width: number; height: number } & GameSettings["config"];
export const HEAD: GameSettings["head"] = { ...DEFAULT_SETTINGS.head };
export const NEAR: GameSettings["near"] = { ...DEFAULT_SETTINGS.near };

export function defaultSettings(): GameSettings {
    return {
        config: { ...DEFAULT_SETTINGS.config },
        head: { ...DEFAULT_SETTINGS.head },
        near: { ...DEFAULT_SETTINGS.near },
    };
}

function readNumbers<T extends Record<string, number>>(
    defaults: T,
    saved: unknown,
): MutableNumbers<T> {
    const result = { ...defaults } as MutableNumbers<T>;
    if (typeof saved !== "object" || saved === null) return result;
    const values = saved as Record<string, unknown>;
    for (const key of Object.keys(defaults) as (keyof T)[]) {
        const value = values[String(key)];
        if (typeof value === "number" && Number.isFinite(value))
            result[key] = value;
    }
    return result;
}

function normalizeSettings(settings: GameSettings): GameSettings {
    settings.config.sleepAfterMax = Math.max(
        settings.config.sleepAfterMax,
        settings.config.drowsyAfterMax + 0.1,
    );
    settings.config.sleepAfterAbsence = Math.max(
        settings.config.sleepAfterAbsence,
        settings.config.retreatAfter,
    );
    settings.config.strokeMaxSpeed = Math.max(
        settings.config.strokeMaxSpeed,
        settings.config.strokeMinSpeed,
    );
    settings.config.peekDuration = Math.min(
        settings.config.peekDuration,
        settings.config.peekEvery,
    );
    settings.head.rx = Math.max(1, settings.head.rx);
    settings.head.ry = Math.max(1, settings.head.ry);
    settings.near.rx = Math.max(1, settings.near.rx);
    settings.near.ry = Math.max(1, settings.near.ry);
    return settings;
}

export function loadSettings(): GameSettings {
    const defaults = defaultSettings();
    try {
        const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
        if (!saved) return defaults;
        const values = JSON.parse(saved) as Record<string, unknown>;
        return normalizeSettings({
            config: readNumbers(defaults.config, values.config),
            head: readNumbers(defaults.head, values.head),
            near: readNumbers(defaults.near, values.near),
        });
    } catch {
        return defaults;
    }
}

export function applySettings(settings: GameSettings) {
    Object.assign(CONFIG, settings.config);
    Object.assign(HEAD, settings.head);
    Object.assign(NEAR, settings.near);
}

export function saveSettings(settings: GameSettings) {
    const normalized = normalizeSettings({
        config: { ...settings.config },
        head: { ...settings.head },
        near: { ...settings.near },
    });
    try {
        const defaults = defaultSettings();
        const overrides = {
            config: Object.fromEntries(
                Object.entries(normalized.config).filter(
                    ([key, value]) =>
                        value !==
                        defaults.config[key as keyof typeof defaults.config],
                ),
            ),
            head: Object.fromEntries(
                Object.entries(normalized.head).filter(
                    ([key, value]) =>
                        value !==
                        defaults.head[key as keyof typeof defaults.head],
                ),
            ),
            near: Object.fromEntries(
                Object.entries(normalized.near).filter(
                    ([key, value]) =>
                        value !==
                        defaults.near[key as keyof typeof defaults.near],
                ),
            ),
        };
        const hasOverrides = Object.values(overrides).some(
            (group) => Object.keys(group).length > 0,
        );
        if (hasOverrides)
            localStorage.setItem(
                SETTINGS_STORAGE_KEY,
                JSON.stringify(overrides),
            );
        else localStorage.removeItem(SETTINGS_STORAGE_KEY);
    } catch {
        // Storage may be disabled; the current session still uses the setting.
    }
    return normalized;
}
