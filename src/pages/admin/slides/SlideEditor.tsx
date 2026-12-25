import { useEffect, useRef, useState } from "react";
import { AArrowDown, AArrowUp, CopyPlus, ImageUp, Trash2 } from "lucide-react";
import { btn, cx, input, secondary } from "../ui";
import { addPlace, areaOf, boxCount, boxOf, canChange, copyBox, districtNames, loadMandals, makeEditable, mapColors, mapOf, markDistrict, markSpot, mountSlide, removeBox, removePlace, resize, saved, seriesOf, setArea, setDistrict, setMonth, setSeries, settle, slideFonts, spotsOf, typed, type Mandal, type SlideLang } from "./dom";
import { SlideFrame } from "./SlideView";

/** The chosen picture as a data URL, not bigger than a full slide needs. */
async function pictureFrom(file: File) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1920 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return file.type === "image/png" ? c.toDataURL("image/png") : c.toDataURL("image/jpeg", 0.88);
}

/**
 * One slide with its texts and pictures open for editing. It draws the slide once and then leaves it to the person,
 * so give it a new `key` to show another slide or an undone change.
 */
export default function SlideEditor({ html, lang, page, onChange }: { html: string; lang: SlideLang; page: number; onChange: (html: string, step: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const steps = useRef(0); // so that each press of a button is its own step
  const [text, setText] = useState<HTMLElement | null>(null);
  const [picture, setPicture] = useState<HTMLImageElement | null>(null);
  const [box, setBox] = useState<HTMLElement | null>(null);
  const [fits, setFits] = useState(true);
  const [error, setError] = useState("");
  const [series, setSeriesState] = useState<number[][] | null>(null);
  const [map, setMap] = useState<ReturnType<typeof mapOf>>(null);
  const [calendar, setCalendar] = useState(false);
  const [districts, setDistricts] = useState<ReturnType<typeof districtNames>>([]);
  const [area, setAreaState] = useState<ReturnType<typeof areaOf>>(null);
  const [mandals, setMandals] = useState<Mandal[]>([]);
  const [spots, setSpots] = useState<string[]>([]);
  const readMap = (sec: HTMLElement) => {
    setMap(mapOf(sec));
    setSpots(spotsOf(sec));
  };
  const [tool, setTool] = useState<keyof typeof mapColors | "place">("first");
  const first = useRef({ html, page, onChange, onMap: (_e: MouseEvent, _t: Element) => {} });
  useEffect(() => {
    first.current.onChange = onChange;
  });

  const section = () => host.current!.shadowRoot!.querySelector("section")!;
  /** `step` names the change, so that typing in one text is undone as one step. */
  const commit = (step: string) => first.current.onChange(saved(section()), step);

  useEffect(() => {
    const el = host.current!;
    const stop = new AbortController();
    const on = <K extends keyof HTMLElementEventMap>(name: K, fn: (e: HTMLElementEventMap[K], t: HTMLElement) => void) =>
      el.shadowRoot!.addEventListener(name, (e) => fn(e as HTMLElementEventMap[K], e.target as HTMLElement), { signal: stop.signal });
    const sec = mountSlide(el, first.current.html, lang, first.current.page);
    makeEditable(sec);
    setSeriesState(seriesOf(sec));
    readMap(sec);
    setCalendar(!!sec.querySelector(".cal"));
    setAreaState(areaOf(sec));
    setDistricts(sec.querySelector(".one,.map[data-area]") ? districtNames() : []);
    el.dataset.edit = "";
    void slideFonts().then(() => !stop.signal.aborted && setFits(settle(sec)));

    let visit = 0;
    let arrived = false; // the click that brought the person to this text is still on its way
    /** A place to fill in is chosen as a whole, so that typing replaces it. */
    const pickAll = (t: HTMLElement) => {
      if (t.isContentEditable && /^[“]?\[[^\]]*\][”]?$/.test(t.textContent!.trim())) getSelection()?.selectAllChildren(t);
    };
    on("focusin", (_, t) => {
      visit++;
      if (t.isContentEditable) {
        setText(t);
        setPicture(null);
        setBox(boxOf(t));
      } else if (t instanceof HTMLImageElement) {
        setPicture(t);
        setText(null);
        setBox(null);
      }
      arrived = true;
      pickAll(t);
    });
    on("input", (_, t) => {
      arrived = false;
      setFits(typed(t));
      first.current.onChange(saved(sec), `text ${visit}`);
    });
    on("keydown", (e, t) => {
      if (t instanceof HTMLImageElement && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        file.current!.click();
      } else if (t.isContentEditable && e.key === "Enter" && !e.isComposing) {
        e.preventDefault();
        document.execCommand("insertLineBreak");
      } else if (e.ctrlKey && /^[biu]$/i.test(e.key)) e.preventDefault();
    });
    on("paste", (e) => {
      e.preventDefault();
      document.execCommand("insertText", false, e.clipboardData?.getData("text/plain").replace(/\s*\n\s*/g, " ") ?? "");
    });
    on("drop", (e) => e.preventDefault());
    on("click", (e, t) => {
      if (arrived) pickAll(t);
      arrived = false;
      if (t instanceof HTMLImageElement && canChange(t)) {
        t.focus();
        file.current!.click();
      }
      first.current.onMap(e, t);
    });
    return () => stop.abort();
  }, [lang]);

  const change = (step: string, fn: () => void) => {
    fn();
    makeEditable(section());
    setFits(settle(section()));
    commit(`${step} ${++steps.current}`);
  };
  const put = async (f?: File) => {
    if (!f || !picture) return;
    setError("");
    try {
      const src = await pictureFrom(f);
      change("picture", () => {
        picture.src = src;
        picture.alt = "";
      });
    } catch {
      setError("That picture could not be opened. Use a JPG or PNG file.");
    }
  };
  const mark = (name: string) => {
    if (tool !== "place") change("map", () => markDistrict(section(), name, mapColors[tool]));
    readMap(section());
  };
  const places = area?.kind === "villages" ? (mandals.find((m) => m.en === area.mandal)?.places ?? []) : [];
  const markPlace = (name: string) => {
    const p = places.find((x) => x.en === name)!;
    change("map", () => markSpot(section(), p, tool === "place" ? "#A8452A" : mapColors[tool]));
    readMap(section());
  };
  useEffect(() => {
    first.current.onMap = (e, t) => {
      if (t.matches("[data-place]")) {
        change("place", () => removePlace(t as HTMLElement));
        readMap(section());
      }
      else if (t.matches(".map path")) {
        if (tool === "place") change("place", () => addPlace(section(), e.clientX, e.clientY));
        else mark((t as SVGElement).dataset.en!);
      }
    };
  });
  const wantsMandals = area?.kind === "villages" ? area.district : "";
  useEffect(() => {
    if (!wantsMandals) return;
    let stop = false;
    loadMandals(wantsMandals).then((m) => !stop && setMandals(m), () => !stop && setError("The map could not be loaded. Check the internet and open the slide again."));
    return () => {
      stop = true;
    };
  }, [wantsMandals]);
  const chooseArea = async (district: string, mandal?: string) => {
    setError("");
    const sec = section();
    try {
      const list = await loadMandals(district);
      if (sec !== section()) return;
      change("area", () => setArea(sec, district, list, area!.kind === "villages" ? (list.find((m) => m.en === mandal) ?? list[0]) : undefined));
      readMap(sec);
      setAreaState(areaOf(sec));
      setMandals(list);
    } catch {
      setError("The map could not be loaded. Check the internet and try again.");
    }
  };
  const setPoint = (line: number, i: number, value: string) => {
    const next = series!.map((l, n) => (n === line ? l.map((v, x) => (x === i ? Math.max(0, Number(value) || 0) : v)) : l));
    setSeriesState(next);
    setSeries(section(), next);
    commit(`series ${line} ${i}`);
  };
  const unit = area ? area.kind.slice(0, -1) : "district";
  const small = cx(btn, secondary, "min-h-9 px-3 py-1.5");
  const keepFocus = (e: React.MouseEvent) => e.preventDefault();
  return (
    <div>
      <div className="mb-3 flex min-h-9 flex-wrap items-center gap-2" role="toolbar" aria-label="Change the chosen text or picture">
        {text && (
          <>
            <button type="button" className={small} onMouseDown={keepFocus} onClick={() => change("size", () => resize(text, 1 / 1.1))}><AArrowDown className="size-4" /> Smaller</button>
            <button type="button" className={small} onMouseDown={keepFocus} onClick={() => change("size", () => resize(text, 1.1))}><AArrowUp className="size-4" /> Bigger</button>
          </>
        )}
        {box && (
          <>
            <button type="button" className={small} onMouseDown={keepFocus} onClick={() => change("copy", () => copyBox(box))}><CopyPlus className="size-4" /> Copy this box</button>
            <button type="button" className={small} onMouseDown={keepFocus} disabled={boxCount(box) < 2} onClick={() => { change("remove", () => removeBox(box)); setText(null); setBox(null); }}><Trash2 className="size-4" /> Remove this box</button>
          </>
        )}
        {picture && <button type="button" className={small} onClick={() => file.current!.click()}><ImageUp className="size-4" /> Change picture</button>}
        {!text && !picture && !map && <p className="text-sm text-muted">Click any text to change it, or a picture to put in your own.</p>}
      </div>
      <SlideFrame host={host} className="rounded-lg border border-line shadow-sm" />
      <input ref={file} type="file" accept="image/*" className="hidden" aria-label="Choose a picture" onChange={(e) => { void put(e.target.files?.[0]); e.target.value = ""; }} />
      {!fits && <p role="alert" className="mt-3 rounded-md bg-amber-50 px-4 py-2.5 text-sm text-amber-900">This is too much for one slide. Shorten a text or remove a box.</p>}
      {error && <p role="alert" className="mt-3 rounded-md bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-800">{error}</p>}
      {map && (
        <fieldset className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
          <legend className="mb-2 text-sm font-semibold">Click on the map to</legend>
          {([["first", `Colour a ${unit}`], ["second", "Use the second colour"], ["place", area ? "Put a dot on a place" : "Put a dot on a town"]] as const).map(([k, label]) => (
            <label key={k} className="flex items-center gap-2 text-sm">
              <input type="radio" name="map-tool" checked={tool === k} onChange={() => setTool(k)} className="size-4 accent-teal-800" />
              <span aria-hidden className={cx("size-4", k === "place" && "rounded-full")} style={{ background: k === "place" ? "#A8452A" : mapColors[k] }} />
              {label}
            </label>
          ))}
          {tool !== "place" && (
            <select value="" aria-label={`Choose a ${unit} from the list`} onChange={(e) => mark(e.target.value)} className={input}>
              <option value="" disabled>Or choose from the list</option>
              {[["AP", "Andhra Pradesh"], ["TG", "Telangana"]].filter(([s]) => map.some((d) => d.state === s)).map(([s, name]) => (
                <optgroup key={s} label={name}>
                  {map.filter((d) => d.state === s).map((d) => <option key={d.name} value={d.name}>{d.color ? "✓ " : ""}{d.name}</option>)}
                </optgroup>
              ))}
            </select>
          )}
          {places.length > 0 && (
            <select value="" aria-label="Choose a small village from the list" onChange={(e) => markPlace(e.target.value)} className={input}>
              <option value="" disabled>Small villages and hamlets ({places.length})</option>
              {places.map((p) => <option key={p.en} value={p.en}>{spots.includes(p.en) ? "✓ " : ""}{p.en}</option>)}
            </select>
          )}
          {places.length > 0 && <p className="w-full text-[13px] text-muted">Can't find a village? It may have no border of its own, because it lies inside another village. Look in the list of small villages: it is marked with a dot.</p>}
          <p className="w-full text-[13px] text-muted">Click a coloured {unit} or a dot again to take it away. A name on the map can be changed like any other text.</p>
        </fieldset>
      )}
      {districts.length > 0 && (
        <label className="mt-4 flex flex-wrap items-center gap-2 text-sm font-semibold">
          District on the slide
          <select {...(area ? { value: area.district } : { defaultValue: "" })} className={input} onChange={(e) => (area ? void chooseArea(e.target.value) : change("district", () => setDistrict(section(), e.target.value)))}>
            <option value="" disabled>Choose a district</option>
            {[["AP", "Andhra Pradesh"], ["TG", "Telangana"]].map(([s, name]) => (
              <optgroup key={s} label={name}>
                {districts.filter((d) => d.state === s).map((d) => <option key={d.name}>{d.name}</option>)}
              </optgroup>
            ))}
          </select>
          {area?.kind === "villages" && (
            <>
              Mandal
              <select value={area.mandal} aria-label="Mandal on the slide" className={input} onChange={(e) => void chooseArea(area.district, e.target.value)}>
                {!mandals.some((m) => m.en === area.mandal) && <option>{area.mandal}</option>}
                {mandals.map((m) => <option key={m.en}>{m.en}</option>)}
              </select>
            </>
          )}
        </label>
      )}
      {calendar && (
        <label className="mt-4 flex flex-wrap items-center gap-2 text-sm font-semibold">
          Month of the calendar
          <input
            type="month"
            className={input}
            onChange={(e) => {
              const [year, month] = e.target.value.split("-").map(Number);
              if (year > 1999) change("month", () => setMonth(section(), year, month - 1));
            }}
          />
        </label>
      )}
      {series && (
        <fieldset className="mt-4 space-y-2">
          <legend className="mb-2 text-sm font-semibold">Numbers of the chart</legend>
          {series.map((l, n) => (
            <div key={n} className="flex flex-wrap items-center gap-2">
              <span className="w-16 text-sm text-muted">Line {n + 1}</span>
              {l.map((v, i) => <input key={i} type="number" min={0} step="any" aria-label={`Line ${n + 1}, year ${i + 1}`} defaultValue={v} onChange={(e) => setPoint(n, i, e.target.value)} className={cx(input, "w-24")} />)}
            </div>
          ))}
        </fieldset>
      )}
    </div>
  );
}
