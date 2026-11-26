import { useCallback, useEffect, useRef, useState } from "react";
import { Komori } from "./components/Komori";
import { initialState, step, hint, type Hand, type Pose } from "./game/engine";
import {
    applySettings,
    CONFIG,
    defaultSettings,
    loadSettings,
    saveSettings,
    type GameSettings,
} from "./game/config";
import { SleepSound } from "./game/sound";
import { startCamera, cameraError } from "./input/camera";
import { HandFilter } from "./input/hand";
import openHand from "../assets/hand-candidates/lucide/hand-five-pale-orange.svg";
import closedHand from "../assets/hand-candidates/lucide/hand-grab-pale-orange.svg";

type Mode = "setup" | "loading" | "camera" | "mouse";
type SettingsSection = keyof GameSettings;
type OptionField = {
    section: SettingsSection;
    key: string;
    label: string;
    min: number;
    max: number;
    step: number;
    unit: string;
};
const OPTION_GROUPS: { title: string; fields: OptionField[] }[] = [
    {
        title: "顔と待機",
        fields: [
            {
                section: "config",
                key: "greetSeconds",
                label: "顔を出すまで",
                min: 0.2,
                max: 8,
                step: 0.1,
                unit: "秒",
            },
            {
                section: "config",
                key: "peekEvery",
                label: "覗く間隔",
                min: 2,
                max: 30,
                step: 0.5,
                unit: "秒",
            },
            {
                section: "config",
                key: "peekDuration",
                label: "覗いている長さ",
                min: 0.2,
                max: 15,
                step: 0.1,
                unit: "秒",
            },
            {
                section: "config",
                key: "peekReveal",
                label: "覗く深さ",
                min: 0.1,
                max: 1,
                step: 0.05,
                unit: "",
            },
            {
                section: "config",
                key: "hintSeconds",
                label: "案内を表示する時間",
                min: 0,
                max: 60,
                step: 1,
                unit: "秒",
            },
            {
                section: "config",
                key: "awakeBreathPeriod",
                label: "起きている時の呼吸周期",
                min: 1,
                max: 20,
                step: 0.1,
                unit: "秒",
            },
            {
                section: "config",
                key: "awakeBreathScale",
                label: "起きている時の呼吸の強さ",
                min: 0,
                max: 0.02,
                step: 0.001,
                unit: "",
            },
            {
                section: "config",
                key: "sleepBreathPeriod",
                label: "睡眠中の呼吸周期",
                min: 0.5,
                max: 12,
                step: 0.1,
                unit: "秒",
            },
            {
                section: "config",
                key: "sleepBreathScale",
                label: "睡眠中の呼吸の強さ",
                min: 0,
                max: 0.03,
                step: 0.001,
                unit: "",
            },
        ],
    },
    {
        title: "撫でる・驚く",
        fields: [
            {
                section: "config",
                key: "comfortPerSecond",
                label: "顔に近い時の好感度上昇",
                min: 0,
                max: 50,
                step: 0.5,
                unit: "点/秒",
            },
            {
                section: "config",
                key: "calmPerSecond",
                label: "顔から離れた時の上昇",
                min: 0,
                max: 20,
                step: 0.1,
                unit: "点/秒",
            },
            {
                section: "config",
                key: "comfortLoss",
                label: "驚いた時の減少",
                min: 0,
                max: 100,
                step: 1,
                unit: "",
            },
            {
                section: "config",
                key: "absenceLossPerSecond",
                label: "不在時の減少",
                min: 0,
                max: 30,
                step: 0.1,
                unit: "/秒",
            },
            {
                section: "config",
                key: "strokeMinSpeed",
                label: "目を細める速度の下限",
                min: 0,
                max: 800,
                step: 1,
                unit: "px/秒",
            },
            {
                section: "config",
                key: "strokeMaxSpeed",
                label: "目を細める速度の上限",
                min: 0,
                max: 2000,
                step: 10,
                unit: "px/秒",
            },
            {
                section: "config",
                key: "startleSpeed",
                label: "驚く動きの速度",
                min: 100,
                max: 4000,
                step: 50,
                unit: "px/秒",
            },
            {
                section: "config",
                key: "startleHold",
                label: "驚き判定の継続時間",
                min: 0.02,
                max: 1,
                step: 0.01,
                unit: "秒",
            },
            {
                section: "config",
                key: "startleRecovery",
                label: "驚きから戻るまで",
                min: 0.1,
                max: 15,
                step: 0.1,
                unit: "秒",
            },
        ],
    },
    {
        title: "眠る・再開する",
        fields: [
            {
                section: "config",
                key: "retreatAfter",
                label: "殻に戻り始める不在時間",
                min: 1,
                max: 180,
                step: 1,
                unit: "秒",
            },
            {
                section: "config",
                key: "sleepAfterAbsence",
                label: "不在で眠るまで",
                min: 2,
                max: 300,
                step: 1,
                unit: "秒",
            },
            {
                section: "config",
                key: "drowsyAfterMax",
                label: "最大からうとうとまで",
                min: 0.1,
                max: 60,
                step: 0.1,
                unit: "秒",
            },
            {
                section: "config",
                key: "sleepAfterMax",
                label: "最大から眠るまで",
                min: 0.2,
                max: 120,
                step: 0.1,
                unit: "秒",
            },
            {
                section: "config",
                key: "sleepMinimum",
                label: "眠っている最短時間",
                min: 0.1,
                max: 60,
                step: 0.1,
                unit: "秒",
            },
            {
                section: "config",
                key: "rearmAbsence",
                label: "再開前に手を離す時間",
                min: 0.1,
                max: 15,
                step: 0.1,
                unit: "秒",
            },
            {
                section: "config",
                key: "absenceGrace",
                label: "手の検出切れを待つ時間",
                min: 0,
                max: 5,
                step: 0.1,
                unit: "秒",
            },
            {
                section: "config",
                key: "yawnDuration",
                label: "あくびの長さ",
                min: 0.3,
                max: 5,
                step: 0.1,
                unit: "秒",
            },
        ],
    },
    {
        title: "判定範囲",
        fields: [
            {
                section: "head",
                key: "x",
                label: "顔の中心 X",
                min: 0,
                max: 1280,
                step: 5,
                unit: "px",
            },
            {
                section: "head",
                key: "y",
                label: "顔の中心 Y",
                min: 0,
                max: 800,
                step: 5,
                unit: "px",
            },
            {
                section: "head",
                key: "rx",
                label: "顔の判定幅",
                min: 0,
                max: 640,
                step: 5,
                unit: "px",
            },
            {
                section: "head",
                key: "ry",
                label: "顔の判定高さ",
                min: 0,
                max: 400,
                step: 5,
                unit: "px",
            },
            {
                section: "near",
                key: "x",
                label: "驚き判定の中心 X",
                min: 0,
                max: 1280,
                step: 5,
                unit: "px",
            },
            {
                section: "near",
                key: "y",
                label: "驚き判定の中心 Y",
                min: 0,
                max: 800,
                step: 5,
                unit: "px",
            },
            {
                section: "near",
                key: "rx",
                label: "驚き判定の幅",
                min: 0,
                max: 640,
                step: 5,
                unit: "px",
            },
            {
                section: "near",
                key: "ry",
                label: "驚き判定の高さ",
                min: 0,
                max: 400,
                step: 5,
                unit: "px",
            },
        ],
    },
];

function readOption(settings: GameSettings, field: OptionField) {
    return (settings[field.section] as Record<string, number>)[field.key];
}

function updateOption(
    settings: GameSettings,
    field: OptionField,
    value: number,
): GameSettings {
    return {
        ...settings,
        [field.section]: {
            ...settings[field.section],
            [field.key]: value,
        },
    } as GameSettings;
}

export default function App() {
    const [draftSettings, setDraftSettings] = useState(() => {
        const saved = loadSettings();
        applySettings(saved);
        return saved;
    });
    const [optionsOpen, setOptionsOpen] = useState(false);
    const [mode, setMode] = useState<Mode>("setup");
    const [state, setState] = useState(initialState);
    const [hand, setHand] = useState<Hand | null>(null);
    const [error, setError] = useState("");
    const [soundOn, setSoundOn] = useState(true);
    const [paused, setPaused] = useState(false);
    const video = useRef<HTMLVideoElement>(null);
    const scene = useRef<SVGSVGElement>(null);
    const input = useRef<Hand | null>(null);
    const pointer = useRef<{ x: number; y: number; pose: Pose } | null>(null);
    const abort = useRef<AbortController | null>(null);
    const sound = useRef(new SleepSound());
    const controller = useRef(initialState());
    const filter = useRef(new HandFilter());
    const request = useRef(0);
    const modeRef = useRef<Mode>(mode);
    modeRef.current = mode;

    const leave = useCallback(() => {
        request.current++;
        abort.current?.abort();
        abort.current = null;
        sound.current.stop();
        input.current = null;
        pointer.current = null;
        filter.current.reset();
        setHand(null);
        setMode("setup");
        controller.current = initialState();
        setState(controller.current);
    }, []);

    const openOptions = () => {
        setDraftSettings(loadSettings());
        setOptionsOpen(true);
    };

    const applyOptions = () => {
        const saved = saveSettings(draftSettings);
        applySettings(saved);
        setDraftSettings(saved);
        setOptionsOpen(false);
    };

    const resetOptions = () => {
        const defaults = saveSettings(defaultSettings());
        applySettings(defaults);
        setDraftSettings(defaults);
    };

    const begin = async (next: "camera" | "mouse") => {
        leave();
        setError("");
        const id = request.current;
        if (soundOn) void sound.current.unlock().catch(() => setSoundOn(false));
        if (next === "mouse") {
            setMode("mouse");
            return;
        }
        const ac = new AbortController();
        abort.current = ac;
        setMode("loading");
        try {
            await startCamera(
                video.current!,
                ac.signal,
                (value) => {
                    if (request.current === id) input.current = value;
                },
                (err) => {
                    if (request.current !== id) return;
                    leave();
                    setError(cameraError(err));
                },
            );
            if (!ac.signal.aborted && request.current === id) setMode("camera");
        } catch (err) {
            if (ac.signal.aborted || request.current !== id) return;
            leave();
            setError(cameraError(err));
        }
    };

    useEffect(() => {
        let frame = 0,
            last = performance.now();
        const tick = (now: number) => {
            const dt = Math.min((now - last) / 1000, 0.1);
            last = now;
            if (!document.hidden) {
                if (modeRef.current === "mouse") {
                    const p = pointer.current;
                    input.current = p
                        ? filter.current.update(p, p.pose, now)
                        : null;
                }
                if (
                    modeRef.current === "camera" ||
                    modeRef.current === "mouse"
                ) {
                    controller.current = step(
                        controller.current,
                        input.current,
                        dt,
                    );
                    setState(controller.current);
                    setHand(
                        (previous) =>
                            input.current ??
                            (controller.current.absence < CONFIG.absenceGrace
                                ? previous
                                : null),
                    );
                }
            }
            frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        const visibility = () => {
            last = performance.now();
            filter.current.reset();
            input.current = null;
            pointer.current = null;
            setPaused(document.hidden);
            if (document.hidden) sound.current.stop();
        };
        document.addEventListener("visibilitychange", visibility);
        return () => {
            cancelAnimationFrame(frame);
            document.removeEventListener("visibilitychange", visibility);
        };
    }, []);

    useEffect(() => {
        if (
            state.phase === "sleeping" &&
            soundOn &&
            !paused &&
            (mode === "camera" || mode === "mouse")
        )
            sound.current.start();
        else sound.current.stop();
    }, [state.phase, soundOn, paused, mode]);
    useEffect(
        () => () => {
            request.current++;
            abort.current?.abort();
            sound.current.dispose();
        },
        [],
    );
    useEffect(() => {
        const key = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                if (optionsOpen) {
                    setOptionsOpen(false);
                    return;
                }
                leave();
                return;
            }
            if (modeRef.current !== "mouse") return;
            if (e.code === "Space") {
                e.preventDefault();
                if (!e.repeat && pointer.current)
                    pointer.current.pose =
                        pointer.current.pose === "open" ? "closed" : "open";
            }
            if (
                ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(
                    e.key,
                )
            ) {
                e.preventDefault();
                pointer.current ??= { x: 640, y: 460, pose: "open" };
                const p = pointer.current;
                p.x = Math.max(
                    0,
                    Math.min(
                        1280,
                        p.x +
                            (e.key === "ArrowLeft"
                                ? -8
                                : e.key === "ArrowRight"
                                  ? 8
                                  : 0),
                    ),
                );
                p.y = Math.max(
                    0,
                    Math.min(
                        800,
                        p.y +
                            (e.key === "ArrowUp"
                                ? -8
                                : e.key === "ArrowDown"
                                  ? 8
                                  : 0),
                    ),
                );
            }
        };
        window.addEventListener("keydown", key);
        return () => window.removeEventListener("keydown", key);
    }, [leave, optionsOpen]);

    const move = (event: React.PointerEvent<SVGSVGElement>) => {
        if (mode !== "mouse") return;
        const matrix = event.currentTarget.getScreenCTM();
        if (!matrix) return;
        const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(
            matrix.inverse(),
        );
        pointer.current = {
            x: p.x,
            y: p.y,
            pose: pointer.current?.pose ?? "open",
        };
    };
    const playing = mode === "camera" || mode === "mouse";
    const visibleHand = playing && hand && state.phase !== "sleeping";
    const status = hint(state);
    return (
        <main className={`app ${mode === "mouse" ? "mouse-mode" : ""}`}>
            <video
                ref={video}
                className="camera-input"
                muted
                playsInline
                aria-hidden="true"
            />
            <svg
                ref={scene}
                className="scene"
                viewBox="0 0 1280 800"
                role="img"
                aria-label={`こもり。${playing ? status : "はじめまして。"}`}
                data-phase={state.phase}
                data-reveal={state.reveal.toFixed(2)}
                data-comfort={state.comfort.toFixed(1)}
                onPointerMove={move}
                onPointerLeave={() => {
                    pointer.current = null;
                    filter.current.reset();
                }}
                onPointerDown={(event) => {
                    if (mode === "mouse") {
                        move(event);
                        if (pointer.current) pointer.current.pose = "closed";
                    }
                }}
                onPointerUp={() => {
                    if (pointer.current) pointer.current.pose = "open";
                }}
            >
                {playing && (
                    <text
                        x="64"
                        y="79"
                        className="wordmark"
                    >
                        こもり
                    </text>
                )}
                {playing && (
                    <g
                        role="progressbar"
                        aria-label="好感度"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(state.comfort)}
                        data-testid="affection-gauge"
                    >
                        <text
                            x="64"
                            y="123"
                            className="affection-label"
                        >
                            なかよし
                        </text>
                        <rect
                            x="64"
                            y="134"
                            width="230"
                            height="10"
                            rx="5"
                            className="affection-track"
                        />
                        <rect
                            x="64"
                            y="134"
                            width={230 * (state.comfort / 100)}
                            height="10"
                            rx="5"
                            className="affection-value"
                        />
                    </g>
                )}
                <Komori
                    state={playing ? state : initialState()}
                    hand={hand}
                />
                {visibleHand && (
                    <image
                        data-testid="hand"
                        data-pose={hand.pose}
                        href={hand.pose === "closed" ? closedHand : openHand}
                        x={hand.x - 64}
                        y={hand.y - 64}
                        width="128"
                        height="128"
                        className="hand"
                        opacity={Math.max(
                            0,
                            1 - state.absence / CONFIG.absenceGrace,
                        )}
                    />
                )}
                {playing && (
                    <text
                        x="640"
                        y="729"
                        textAnchor="middle"
                        className="hint"
                        key={status}
                    >
                        {status}
                    </text>
                )}
            </svg>
            <p
                className="sr-only"
                aria-live="polite"
            >
                {playing ? status : ""}
            </p>
            {!playing && (
                <section
                    className="setup"
                    aria-label="体験の準備"
                >
                    <div className="setup-copy">
                        <h1 className="setup-title">こもり</h1>
                        {mode === "setup" && (
                            <p className="setup-instruction">
                                マウスでは、押している間はグー。手を画面の外へ動かすと離れます。
                            </p>
                        )}
                        {mode === "loading" && (
                            <p className="setup-instruction">
                                カメラと手の準備をしています。
                            </p>
                        )}
                        {error && (
                            <p
                                className="error"
                                role="alert"
                            >
                                {error}
                            </p>
                        )}
                        <div className="setup-actions">
                            {mode === "loading" ? (
                                <button
                                    className="text-button"
                                    onClick={leave}
                                >
                                    準備をやめる
                                </button>
                            ) : (
                                <>
                                    <button
                                        className="primary"
                                        onClick={() => void begin("camera")}
                                    >
                                        カメラを使って、会ってみる{" "}
                                        <span aria-hidden="true">→</span>
                                    </button>
                                    <button
                                        className="text-button"
                                        onClick={() => void begin("mouse")}
                                    >
                                        マウスでためす
                                    </button>
                                </>
                            )}
                        </div>
                        {mode === "setup" && (
                            <button
                                className="text-button options-trigger"
                                type="button"
                                aria-haspopup="dialog"
                                onClick={openOptions}
                            >
                                オプション
                            </button>
                        )}
                    </div>
                </section>
            )}
            {!playing && optionsOpen && (
                <div
                    className="options-backdrop"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget)
                            setOptionsOpen(false);
                    }}
                >
                    <section
                        className="options-panel"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="options-title"
                    >
                        <header className="options-header">
                            <div>
                                <h2 id="options-title">オプション</h2>
                                <p>
                                    調整した値は、このブラウザに保存されます。
                                </p>
                            </div>
                            <button
                                className="text-button"
                                type="button"
                                onClick={() => setOptionsOpen(false)}
                            >
                                閉じる
                            </button>
                        </header>
                        <form
                            className="options-form"
                            onSubmit={(event) => {
                                event.preventDefault();
                                applyOptions();
                            }}
                        >
                            {OPTION_GROUPS.map((group) => (
                                <details
                                    className="options-group"
                                    key={group.title}
                                    open
                                >
                                    <summary>{group.title}</summary>
                                    <div className="options-fields">
                                        {group.fields.map((field) => (
                                            <label
                                                className="option-field"
                                                key={`${field.section}-${field.key}`}
                                            >
                                                <span>{field.label}</span>
                                                <span className="option-value">
                                                    <input
                                                        type="number"
                                                        min={field.min}
                                                        max={field.max}
                                                        step={field.step}
                                                        value={readOption(
                                                            draftSettings,
                                                            field,
                                                        )}
                                                        onChange={(event) => {
                                                            const value =
                                                                event
                                                                    .currentTarget
                                                                    .valueAsNumber;
                                                            if (
                                                                Number.isFinite(
                                                                    value,
                                                                )
                                                            )
                                                                setDraftSettings(
                                                                    (current) =>
                                                                        updateOption(
                                                                            current,
                                                                            field,
                                                                            value,
                                                                        ),
                                                                );
                                                        }}
                                                    />
                                                    {field.unit && (
                                                        <small>
                                                            {field.unit}
                                                        </small>
                                                    )}
                                                </span>
                                            </label>
                                        ))}
                                    </div>
                                </details>
                            ))}
                            <p className="options-note">
                                画面サイズとまばたきの速さは固定です。
                            </p>
                            <footer className="options-actions">
                                <button
                                    className="text-button"
                                    type="button"
                                    onClick={resetOptions}
                                >
                                    初期値に戻す
                                </button>
                                <button
                                    className="primary"
                                    type="submit"
                                >
                                    保存する
                                </button>
                            </footer>
                        </form>
                    </section>
                </div>
            )}
        </main>
    );
}
