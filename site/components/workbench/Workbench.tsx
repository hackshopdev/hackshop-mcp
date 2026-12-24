"use client";

import { type CSSProperties, type PointerEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { track } from "@/lib/analytics";
import { buildCost, formatMinutes, PRINTERS, usd } from "@/lib/workbench/cost";
import { connection, hasMoved, type Point } from "@/lib/workbench/pins";
import type { Kit, Wire } from "@/lib/workbench/types";
import { COLORWAYS, type Colorway } from "./colorways";
import type { Mode } from "./engine/bench";
import { Stage } from "./Stage";
import s from "./workbench.module.css";

const MODES: { id: Mode; label: string }[] = [
  { id: "assembly", label: "Assembly" },
  { id: "wiring", label: "Wiring" },
  { id: "cost", label: "Print and cost" },
];

/** On a phone the list is longer than the screen: bring the model back when a choice changes it. */
const showStage = () => {
  const stage = document.getElementById("bench-stage");
  if (stage && stage.getBoundingClientRect().top < 0) stage.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
};

const touches = (wire: Wire, pin: string) => wire.from === pin || wire.to === pin;

export function Workbench({ kit }: { kit: Kit }) {
  const [mode, setMode] = useState<Mode>("assembly");
  const [colorway, setColorway] = useState(COLORWAYS[0].id);
  const [step, setStep] = useState(kit.steps.length);
  const [seek, setSeek] = useState<{ t: number } | null>(null);
  const [wireId, setWireId] = useState<string | null>(kit.wires[0].id);
  const [moduleId, setModuleId] = useState<string | null>(null);
  const [focus, setFocus] = useState<{ module?: string; wire?: string } | null>(null);
  const [peek, setPeek] = useState<string | null>(null);
  const pressed = useRef<Point | null>(null);
  const [pin, setPin] = useState<string | null>(null);
  const [glow, setGlow] = useState<{ parts?: string[]; codes?: string[] } | null>(null);
  const [owned, setOwned] = useState<ReadonlySet<string>>(new Set());
  const [infill, setInfill] = useState(20);
  const [perKg, setPerKg] = useState(28);
  const [printer, setPrinter] = useState(PRINTERS[0]);

  const open = useCallback((next: Mode) => {
    setMode(next);
    setFocus(null);
    setGlow(null);
    setPin(null);
    setPeek(null);
    if (next === "wiring") setSeek({ t: 0 });
    if (next !== "cost") showStage();
    window.history.replaceState(null, "", next === "assembly" ? window.location.pathname : `#${next}`);
    track("workbench_mode", { kit: kit.slug, mode: next });
  }, [kit.slug]);
  useEffect(() => {
    const asked = window.location.hash.slice(1);
    if (asked === "wiring" || asked === "cost") setMode(asked);
    // On a phone the kit strip scrolls sideways: bring this kit into view.
    const here = document.querySelector<HTMLElement>('nav[aria-label="Workbench kits"] [aria-current="page"]');
    const strip = here?.closest("ul");
    if (here && strip) strip.scrollLeft = here.offsetLeft - strip.offsetLeft - (strip.clientWidth - here.offsetWidth) / 2;
  }, []);

  const lit = useMemo(() => {
    if (pin) return kit.wires.filter((wire) => touches(wire, pin)).map((wire) => wire.id);
    if (peek) return [peek];
    if (wireId) return [wireId];
    if (moduleId) return kit.wires.filter((wire) => [wire.from, wire.to].some((end) => end.startsWith(moduleId + "."))).map((wire) => wire.id);
    return [];
  }, [kit, pin, peek, wireId, moduleId]);
  const tags = useMemo(() => {
    if (lit.length === 1) { const wire = kit.wires.find((item) => item.id === lit[0])!; return [wire.from, wire.to]; }
    return pin ? [pin] : [];
  }, [kit, lit, pin]);

  const pickWire = (wire: Wire) => {
    setWireId(wire.id);
    setPin(null);
    setModuleId(null);
    setPeek(null);
    setFocus({ wire: wire.id });
    showStage();
    track("workbench_wire", { kit: kit.slug, wire: wire.id });
  };
  const hoverWire = (event: PointerEvent, id: string) => {
    if (event.pointerType !== "mouse" || !hasMoved(pressed.current, { x: event.clientX, y: event.clientY })) return;
    pressed.current = null;
    setPeek(id);
  };
  const pickModule = (id: string) => {
    const off = moduleId === id;
    setModuleId(off ? null : id);
    setWireId(null);
    setFocus(off ? null : { module: id });
    if (!off) showStage();
  };
  const pickPin = useCallback((key: string) => {
    const wire = kit.wires.find((item) => touches(item, key));
    if (!wire) return;
    setWireId(wire.id);
    setModuleId(null);
    setPeek(null);
    setPin(null);
    setFocus({ wire: wire.id });
  }, [kit]);

  const index = kit.wires.findIndex((wire) => wire.id === wireId);
  const active = index >= 0 ? kit.wires[index] : null;
  const cost = buildCost(kit, { owned, infill, perKg, printer });
  const own = (id: string) => setOwned((now) => { const next = new Set(now); if (!next.delete(id)) next.add(id); return next; });
  const steps = kit.steps.length;

  return (
    <div className={s.bench}>
      <Stage
        kit={kit} mode={mode} colorway={colorway} lit={lit} tags={tags} focus={focus} glow={glow} seek={seek}
        wireNav={index >= 0 ? { index, pick: (next) => pickWire(kit.wires[next]) } : undefined}
        onPinHover={setPin} onPinPick={pickPin} onStep={setStep}
      />
      <div className={s.side}>
        <div className={s.tabs} role="tablist" aria-label="Workbench views">
          {MODES.map((item, i) => (
            <button
              key={item.id} type="button" role="tab" id={`tab-${item.id}`} aria-controls={`panel-${item.id}`} aria-selected={mode === item.id} tabIndex={mode === item.id ? 0 : -1}
              onClick={() => open(item.id)}
              onKeyDown={(event) => {
                const by = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
                if (!by) return;
                const next = MODES[(i + by + MODES.length) % MODES.length].id;
                open(next);
                document.getElementById(`tab-${next}`)?.focus();
              }}
            >
              {item.label}
            </button>
          ))}
        </div>

        <section className={s.panel} role="tabpanel" id="panel-assembly" aria-labelledby="tab-assembly" hidden={mode !== "assembly"}>
          <p className={s.lead}>{kit.summary}</p>
          <fieldset className={s.swatches}>
            <legend>Filament</legend>
            {COLORWAYS.map((set: Colorway) => (
              <label key={set.id} title={set.name}>
                <input type="radio" name="colorway" value={set.id} checked={colorway === set.id} onChange={() => setColorway(set.id)} />
                <span style={{ background: `linear-gradient(135deg, ${set.shell} 50%, ${set.accent} 50%)` }} />
                <span className={s.srOnly}>{set.name}</span>
              </label>
            ))}
          </fieldset>
          <h2>Build order</h2>
          <ol className={s.steps}>
            {kit.steps.map((item, i) => (
              <li key={item.title} data-now={step === i + 1}>
                <button type="button" aria-current={step === i + 1 ? "step" : undefined} onClick={() => { setSeek({ t: i + 1 === steps ? 0 : Math.min(1, ((steps - i - 1.35) / (steps - 1)) * 0.5 + 0.25) }); showStage(); }}>
                  <b>{i + 1}</b><span>{item.title}</span>
                </button>
                <div><p>{item.text}</p>{item.check ? <p className={s.check}>Check: {item.check}</p> : null}</div>
              </li>
            ))}
          </ol>
        </section>

        <section className={s.panel} role="tabpanel" id="panel-wiring" aria-labelledby="tab-wiring" hidden={mode !== "wiring"} onPointerDown={(event) => { pressed.current = { x: event.clientX, y: event.clientY }; }}>
          <p className={s.lead}>Pick a module or a wire, or point at any pin on the model.</p>
          <div className={s.chips}>
            {kit.modules.map((module) => (
              <button key={module.id} type="button" aria-pressed={moduleId === module.id} onClick={() => pickModule(module.id)}>{module.short}</button>
            ))}
          </div>
          {moduleId ? <p className={s.note}><strong>{kit.modules.find((item) => item.id === moduleId)!.name}.</strong> {kit.modules.find((item) => item.id === moduleId)!.text}</p> : null}
          <div className={s.wireNav}>
            <span>{index >= 0 ? `Wire ${index + 1} of ${kit.wires.length}` : `${kit.wires.length} wires`}</span>
            <button type="button" disabled={index <= 0} onClick={() => pickWire(kit.wires[index - 1])}>Back</button>
            <button type="button" disabled={index === kit.wires.length - 1} onClick={() => pickWire(kit.wires[index + 1])}>Next wire</button>
          </div>
          {active ? (
            <div className={s.wireMore} style={{ "--wire": active.glow ?? active.color } as CSSProperties} aria-live="polite">
              <h3>{active.name}</h3>
              <p>{active.instruction}</p>
              {active.warning ? <p className={s.warn}>{active.warning}</p> : null}
              <p className={s.meta}>{[active.signal, active.gauge, active.lengthMm ? `${active.lengthMm} mm` : null, `Step ${active.step}: ${kit.steps[active.step - 1].title}`].filter(Boolean).join(" · ")}</p>
            </div>
          ) : null}
          <ol className={s.wires} onPointerLeave={() => setPeek(null)}>
            {kit.wires.map((wire) => {
              const { from, to } = connection(kit, wire);
              const on = wire.id === wireId;
              return (
                <li key={wire.id} data-on={on || lit.includes(wire.id)}>
                  <button type="button" aria-pressed={on} onClick={() => pickWire(wire)} onPointerMove={(event) => hoverWire(event, wire.id)}>
                    <i style={{ background: wire.color, boxShadow: wire.glow ? `inset 0 0 0 1px ${wire.glow}` : undefined }} />
                    <span className={s.wireName}>{wire.name}</span>
                    <span className={s.route}>{from.module.short} <b>{from.pin.label}</b> → {to.module.short} <b>{to.pin.label}</b></span>
                    <span className={s.wireVolts}>{wire.volts}</span>
                  </button>
                </li>
              );
            })}
          </ol>
          <p className={s.fine}>{kit.wiringNote}</p>
        </section>

        <section className={s.panel} role="tabpanel" id="panel-cost" aria-labelledby="tab-cost" hidden={mode !== "cost"}>
          <div className={s.total} aria-live="polite">
            <div><span>To buy today</span><strong>{usd(cost.checkout)}</strong></div>
            <div><span>Used in this build</span><b>{usd(cost.used)}</b></div>
            <div><span>Print time</span><b>{formatMinutes(cost.print.minutes)}</b></div>
            <div><span>Filament</span><b>{Math.round(cost.print.grams)} g</b></div>
          </div>
          <p className={s.fine}>
            Shipping and tax not included.{cost.unpriced ? ` ${cost.unpriced} small ${cost.unpriced === 1 ? "item has" : "items have"} no published price and ${cost.unpriced === 1 ? "isn't" : "aren't"} counted.` : ""}
          </p>
          <div className={s.sliders}>
            <label><span>Filament price <b>{usd(perKg)}/kg</b></span><input type="range" min="10" max="60" step="1" value={perKg} onChange={(event) => setPerKg(Number(event.target.value))} /></label>
            <label><span>Infill <b>{infill}%</b></span><input type="range" min="0" max="100" step="5" value={infill} onChange={(event) => setInfill(Number(event.target.value))} /></label>
          </div>
          <fieldset className={s.segment}>
            <legend>Printer</legend>
            {PRINTERS.map((item) => (
              <label key={item.id}><input type="radio" name="printer" checked={printer.id === item.id} onChange={() => setPrinter(item)} /><span>{item.name}</span></label>
            ))}
          </fieldset>
          <h2>Parts <small>Tick what you already have</small></h2>
          <ul className={s.bom} onPointerLeave={() => setGlow(null)}>
            <li data-owned={cost.filament.owned}>
              <label><input type="checkbox" checked={cost.filament.owned} onChange={() => own("filament")} /><span><strong>PLA filament, 1 kg spool</strong><small>This build uses {Math.round(cost.print.grams)} g, worth {usd(cost.filament.used)}</small></span></label>
              <b>{usd(cost.filament.checkout)}</b>
            </li>
            {cost.lines.map((line) => (
              <li key={line.sku} data-owned={line.owned} onPointerEnter={(event) => event.pointerType === "mouse" && setGlow(line.codes.length ? { codes: line.codes } : null)}>
                <label>
                  <input type="checkbox" checked={line.owned} onChange={() => own(line.sku)} />
                  <span>
                    <strong>{line.need > 1 ? `${line.need} × ` : ""}{line.name}</strong>
                    <small>{[line.use, line.pack > 1 ? `sold in packs of ${line.pack}` : null].filter(Boolean).join(" · ")}</small>
                  </span>
                </label>
                <a href={line.url} target="_blank" rel="noopener noreferrer" aria-label={`${line.name} at the seller`}>{line.checkout === null ? "See seller" : usd(line.checkout)}</a>
              </li>
            ))}
          </ul>
          <h2>Prints</h2>
          <table className={s.prints}>
            <thead><tr><th scope="col">Part</th><th scope="col">Plastic</th><th scope="col">Time</th></tr></thead>
            <tbody>
              {cost.print.parts.map((part) => (
                <tr key={part.id} onPointerEnter={(event) => event.pointerType === "mouse" && setGlow({ parts: [part.id] })} onPointerLeave={() => setGlow(null)}>
                  <th scope="row">{part.name}</th><td>{part.grams.toFixed(1)} g</td><td>{formatMinutes(part.minutes)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className={s.fine}>
            Estimates. Weight comes from each part&apos;s real surface and volume. Time assumes 0.2 mm layers and {printer.flow} mm³ of plastic a second on average; supports aren&apos;t counted. Your slicer will be closer. Prices checked {kit.bom.reduce((old, line) => (line.checked < old ? line.checked : old), "9999")} or later.
          </p>
        </section>

        <div className={s.files}>
          {kit.files.length === 0 && <p>Printable CAD, STL and PDF files are currently unavailable for this digital prototype. <a href="/guides">Browse available build guides and downloads</a>.</p>}
          {kit.files.map((file) => (
            <a key={file.kind} href={file.url} {...(file.url.startsWith("/") ? { download: true } : { target: "_blank", rel: "noopener noreferrer" })} onClick={() => track("workbench_file", { kit: kit.slug, kind: file.kind })}>
              <b>{file.kind}</b><span>{file.label}</span>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
