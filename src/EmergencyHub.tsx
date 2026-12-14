import { useState, type FormEvent } from "react";
import {
  emergencyHotlines,
  formatThaiDateNow,
  formatThaiTimeNow,
  sosUrgencyMeta,
  survivalGuides,
  vulnerableOptions,
  type BagItem,
  type SosRequest,
  type SosStatus,
  type SosUrgency,
  type UserLocation,
} from "./prototypeStore";

export type EmergencyTab = "sos" | "guide" | "bag";

const statusOrder: SosStatus[] = ["รอการประสานงาน", "กำลังเข้าช่วยเหลือ", "ช่วยเหลือแล้ว"];
const statusStyle: Record<SosStatus, string> = {
  รอการประสานงาน: "bg-[#fef3c7] text-[#92400e] border-[#fcd34d]",
  กำลังเข้าช่วยเหลือ: "bg-[#dbeafe] text-[#1e40af] border-[#93c5fd]",
  ช่วยเหลือแล้ว: "bg-[#dcfce7] text-[#166534] border-[#86efac]",
};

const toneStyle = {
  red: "border-[#fca5a5] bg-[#fef2f2] text-[#991b1b] dark:bg-[#3b1c1c] dark:border-[#7f1d1d] dark:text-[#fecaca]",
  amber:
    "border-[#fcd34d] bg-[#fffbeb] text-[#92400e] dark:bg-[#3b2f13] dark:border-[#854d0e] dark:text-[#fde68a]",
  blue: "border-[#93c5fd] bg-[#eff6ff] text-[#1e40af] dark:bg-[#172554] dark:border-[#1d4ed8] dark:text-[#bfdbfe]",
  teal: "border-[#5eead4] bg-[#f0fdfa] text-[#115e59] dark:bg-[#134e4a] dark:border-[#0f766e] dark:text-[#99f6e4]",
} as const;

const bagCategories: BagItem["category"][] = [
  "น้ำและอาหาร",
  "ยาและสุขภาพ",
  "เอกสารสำคัญ",
  "อุปกรณ์ฉุกเฉิน",
];

function MiniIcon({ d, size = 16 }: { d: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

export function EmergencyHub({
  tab,
  onTab,
  defaultName,
  defaultProvince,
  defaultDisaster,
  provinceNames,
  disasters,
  userLocation,
  gpsBusy,
  gpsMessage,
  onRequestGps,
  sosRequests,
  onAddSos,
  onCycleSosStatus,
  onDeleteSos,
  onViewSosOnMap,
  bagItems,
  bagChecked,
  onToggleBagItem,
  onAddBagItem,
  onDeleteBagItem,
  onResetBag,
}: {
  tab: EmergencyTab;
  onTab: (next: EmergencyTab) => void;
  defaultName: string;
  defaultProvince: string;
  defaultDisaster: number;
  provinceNames: string[];
  disasters: string[];
  userLocation: UserLocation;
  gpsBusy: boolean;
  gpsMessage: string;
  onRequestGps: () => void;
  sosRequests: SosRequest[];
  onAddSos: (req: SosRequest) => void;
  onCycleSosStatus: (id: string) => void;
  onDeleteSos: (id: string) => void;
  onViewSosOnMap: (req: SosRequest) => void;
  bagItems: BagItem[];
  bagChecked: string[];
  onToggleBagItem: (id: string) => void;
  onAddBagItem: (label: string, category: BagItem["category"]) => void;
  onDeleteBagItem: (id: string) => void;
  onResetBag: () => void;
}) {
  const [copiedNum, setCopiedNum] = useState<string | null>(null);
  const [guideIdx, setGuideIdx] = useState(defaultDisaster);
  const [sosName, setSosName] = useState(defaultName);
  const [sosPhone, setSosPhone] = useState("");
  const [sosProvince, setSosProvince] = useState(defaultProvince);
  const [peopleCount, setPeopleCount] = useState("1");
  const [urgency, setUrgency] = useState<SosUrgency>("critical");
  const [vulnerable, setVulnerable] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [attachGps, setAttachGps] = useState(true);
  const [sosFeedback, setSosFeedback] = useState("");

  const [newBagLabel, setNewBagLabel] = useState("");
  const [newBagCat, setNewBagCat] = useState<BagItem["category"]>("อุปกรณ์ฉุกเฉิน");

  const guide = survivalGuides[guideIdx] ?? survivalGuides[0];
  const checkedCount = bagItems.filter((item) => bagChecked.includes(item.id)).length;
  const bagPct = bagItems.length ? Math.round((checkedCount / bagItems.length) * 100) : 0;

  async function copyHotline(num: string) {
    try {
      await navigator.clipboard.writeText(num);
      setCopiedNum(num);
      window.setTimeout(() => setCopiedNum((cur) => (cur === num ? null : cur)), 1800);
    } catch {
      setCopiedNum(num);
      window.setTimeout(() => setCopiedNum((cur) => (cur === num ? null : cur)), 1800);
    }
  }

  function toggleVulnerable(label: string) {
    setVulnerable((cur) =>
      cur.includes(label) ? cur.filter((x) => x !== label) : [...cur, label],
    );
  }

  function handleSubmitSos(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const cleanName = sosName.trim();
    const cleanPhone = sosPhone.trim();
    if (!cleanName || !cleanPhone) return;
    const count = Math.max(1, Math.min(99, parseInt(peopleCount, 10) || 1));
    const req: SosRequest = {
      id: `SOS-${Date.now().toString().slice(-5)}`,
      name: cleanName,
      phone: cleanPhone,
      province: sosProvince,
      peopleCount: count,
      urgency,
      vulnerable,
      note: note.trim() || "ต้องการความช่วยเหลือเบื้องต้น (ข้อมูลจำลอง)",
      lat: attachGps ? userLocation.lat : undefined,
      lon: attachGps ? userLocation.lon : undefined,
      createdAt: `${formatThaiDateNow()} · ${formatThaiTimeNow()} น.`,
      status: "รอการประสานงาน",
    };
    onAddSos(req);
    setSosPhone("");
    setNote("");
    setVulnerable([]);
    setPeopleCount("1");
    setSosFeedback(`บันทึกคำขอ ${req.id} แล้ว และปักหมุดบนแผนที่จังหวัด${req.province}เรียบร้อย`);
    window.setTimeout(() => setSosFeedback(""), 4500);
  }

  function handleAddBag(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const label = newBagLabel.trim();
    if (!label) return;
    onAddBagItem(label, newBagCat);
    setNewBagLabel("");
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="screen-head">
        <div className="head-copy">
          <h2>ฉุกเฉิน &amp; เตรียมพร้อม</h2>
          <p>สายด่วน แจ้ง SOS คู่มือ และกระเป๋า 72 ชม.</p>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="หมวดช่วยเหลือฉุกเฉิน"
        className="mx-4 mb-2 grid flex-none grid-cols-3 gap-1 rounded-xl bg-[var(--soft)] p-1"
      >
        {(
          [
            ["sos", "SOS · สายด่วน"],
            ["guide", "คู่มือเอาตัวรอด"],
            ["bag", `กระเป๋า (${checkedCount}/${bagItems.length})`],
          ] as [EmergencyTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`rounded-lg py-1.5 text-[11px] font-bold transition ${
              tab === id
                ? id === "sos"
                  ? "bg-[#dc2626] text-white shadow-sm"
                  : "bg-[var(--surface)] text-[var(--text)] shadow-sm"
                : "text-[var(--muted)]"
            }`}
            onClick={() => onTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="scroller flex-1 overflow-y-auto overscroll-y-contain bg-[var(--soft)] px-3.5 pb-4 pt-2">
        {tab === "sos" && (
          <div className="space-y-3">
            {/* สายด่วนฉุกเฉิน */}
            <section
              aria-label="สายด่วนฉุกเฉิน"
              className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-[13px] font-extrabold text-[#dc2626]">
                  <MiniIcon d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92Z" size={14} />
                  โทรฉุกเฉินด่วน
                </h3>
                <span className="text-[10px] font-semibold text-[var(--muted)]">
                  แตะเพื่อโทร / คัดลอก
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {emergencyHotlines.map((h) => (
                  <div
                    key={h.number}
                    className={`flex flex-col gap-1 rounded-xl border p-2 ${toneStyle[h.tone]}`}
                  >
                    <div className="flex items-baseline justify-between gap-1">
                      <a
                        href={`tel:${h.number}`}
                        className="text-[18px] leading-none font-extrabold tracking-tight hover:underline"
                        aria-label={`โทร ${h.number} ${h.name}`}
                      >
                        {h.number}
                      </a>
                      <button
                        type="button"
                        onClick={() => copyHotline(h.number)}
                        className="rounded-md bg-white/70 px-1.5 py-0.5 text-[9.5px] font-bold text-[#24231e] hover:bg-white"
                      >
                        {copiedNum === h.number ? "คัดลอกแล้ว" : "คัดลอก"}
                      </button>
                    </div>
                    <strong className="text-[11px] leading-tight font-bold">{h.name}</strong>
                    <span className="text-[9.5px] leading-snug opacity-80">{h.detail}</span>
                  </div>
                ))}
              </div>
            </section>

            {/* ฟอร์มส่งคำขอ SOS */}
            <section
              aria-label="ส่งคำขอความช่วยเหลือ SOS"
              className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3"
            >
              <h3 className="mb-1 text-[13px] font-extrabold">แจ้งขอความช่วยเหลือ (SOS)</h3>
              <p className="money-note mb-2.5">
                <MiniIcon d="M12 9v4m0 4h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" size={14} />
                <span>ต้นแบบเพื่อสาธิตเท่านั้น บันทึกในเครื่อง ไม่ได้ส่งให้เจ้าหน้าที่จริง</span>
              </p>

              <form onSubmit={handleSubmitSos} className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <label className="block text-[11px] font-bold text-[var(--muted)]">
                    ชื่อผู้แจ้ง
                    <input
                      className="mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--soft)] px-2.5 py-2 text-[12px] font-medium text-[var(--text)]"
                      value={sosName}
                      onChange={(e) => setSosName(e.target.value)}
                      placeholder="ชื่อ-นามสกุล"
                      required
                    />
                  </label>
                  <label className="block text-[11px] font-bold text-[var(--muted)]">
                    เบอร์ติดต่อกลับ
                    <input
                      className="mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--soft)] px-2.5 py-2 text-[12px] font-medium text-[var(--text)]"
                      type="tel"
                      inputMode="tel"
                      value={sosPhone}
                      onChange={(e) => setSosPhone(e.target.value)}
                      placeholder="08x-xxx-xxxx"
                      required
                    />
                  </label>
                </div>

                <div className="grid grid-cols-[1fr_76px] gap-2">
                  <label className="block text-[11px] font-bold text-[var(--muted)]">
                    จังหวัดที่เกิดเหตุ
                    <select
                      className="mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--soft)] px-2 py-2 text-[12px] font-semibold text-[var(--text)]"
                      value={sosProvince}
                      onChange={(e) => setSosProvince(e.target.value)}
                    >
                      {provinceNames.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-[11px] font-bold text-[var(--muted)]">
                    จำนวนคน
                    <input
                      className="mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--soft)] px-2.5 py-2 text-[12px] font-bold text-[var(--text)]"
                      type="number"
                      min={1}
                      max={99}
                      value={peopleCount}
                      onChange={(e) => setPeopleCount(e.target.value)}
                    />
                  </label>
                </div>

                <div>
                  <span className="mb-1 block text-[11px] font-bold text-[var(--muted)]">
                    ระดับความเร่งด่วน
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {(["critical", "high", "normal"] as SosUrgency[]).map((u) => (
                      <button
                        key={u}
                        type="button"
                        aria-pressed={urgency === u}
                        onClick={() => setUrgency(u)}
                        className={`rounded-lg border px-1.5 py-1.5 text-[10.5px] font-bold transition ${
                          urgency === u
                            ? sosUrgencyMeta[u].badgeClass
                            : "border-[var(--line)] bg-[var(--soft)] text-[var(--muted)]"
                        }`}
                      >
                        {u === "critical" ? "วิกฤต" : u === "high" ? "ด่วนมาก" : "ทั่วไป"}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="mb-1 block text-[11px] font-bold text-[var(--muted)]">
                    กลุ่มเปราะบาง (เลือกได้หลายข้อ)
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {vulnerableOptions.map((item) => {
                      const active = vulnerable.includes(item);
                      return (
                        <button
                          key={item}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleVulnerable(item)}
                          className={`rounded-full border px-2.5 py-1 text-[10.5px] font-bold transition ${
                            active
                              ? "border-[#b45309] bg-[var(--yellow)] text-[#24231e]"
                              : "border-[var(--line)] bg-[var(--soft)] text-[var(--muted)]"
                          }`}
                        >
                          {active ? "✓ " : ""}
                          {item}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="block text-[11px] font-bold text-[var(--muted)]">
                  รายละเอียดสถานการณ์ / จุดสังเกต
                  <textarea
                    rows={2}
                    maxLength={240}
                    className="mt-1 w-full resize-none rounded-xl border border-[var(--line)] bg-[var(--soft)] px-2.5 py-2 text-[12px] font-medium text-[var(--text)]"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="เช่น ระดับน้ำถึงเอว ต้องการน้ำดื่ม/เรืออพยพ บ้านเลขที่..."
                  />
                </label>

                <div className="rounded-xl border border-[var(--line)] bg-[var(--soft)] p-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-1.5 text-[11px] font-bold">
                      <input
                        type="checkbox"
                        checked={attachGps}
                        onChange={(e) => setAttachGps(e.target.checked)}
                        className="accent-[#dc2626]"
                      />
                      <span>แนบพิกัดตำแหน่ง</span>
                    </label>
                    <button
                      type="button"
                      onClick={onRequestGps}
                      disabled={gpsBusy}
                      className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 py-1 text-[10px] font-bold text-[var(--accent-ink)] disabled:opacity-60"
                    >
                      {gpsBusy ? "กำลังหา GPS..." : "ดึง GPS จริง"}
                    </button>
                  </div>
                  <p className="mt-1 text-[10px] text-[var(--muted)]">
                    {userLocation.source === "gps" ? "GPS จริง" : "พิกัดจำลอง"}:{" "}
                    {userLocation.lat.toFixed(4)}, {userLocation.lon.toFixed(4)}
                    {userLocation.accuracy ? ` (±${Math.round(userLocation.accuracy)} ม.)` : ""}
                  </p>
                  {gpsMessage && (
                    <p className="mt-0.5 text-[10px] font-semibold text-[var(--accent-ink)]">
                      {gpsMessage}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#dc2626] px-3 text-[13px] font-extrabold text-white shadow-sm hover:bg-[#b91c1c]"
                >
                  <MiniIcon d="M12 9v4m0 4h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" size={16} />
                  ส่งคำขอความช่วยเหลือ SOS (จำลอง)
                </button>
              </form>

              {sosFeedback && (
                <div
                  role="status"
                  className="mt-2.5 rounded-xl border border-[#86efac] bg-[#dcfce7] px-3 py-2 text-[11px] font-bold text-[#166534]"
                >
                  {sosFeedback}
                </div>
              )}
            </section>

            {/* รายการคำขอ SOS */}
            <section aria-label="รายการคำขอความช่วยเหลือที่บันทึกไว้" className="space-y-2">
              <div className="flex items-center justify-between px-0.5">
                <h3 className="text-[12.5px] font-extrabold">
                  รายการ SOS ในระบบ ({sosRequests.length})
                </h3>
                <span className="text-[10px] text-[var(--muted)]">เก็บในเครื่องอัตโนมัติ</span>
              </div>

              {sosRequests.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[var(--line)] bg-[var(--surface)] px-3 py-4 text-center text-[11.5px] text-[var(--muted)]">
                  ยังไม่มีคำขอ SOS ในระบบ
                </p>
              ) : (
                sosRequests.map((req) => (
                  <article
                    key={req.id}
                    className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5">
                        <strong className="text-[12px] font-extrabold">{req.id}</strong>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[9.5px] font-bold ${sosUrgencyMeta[req.urgency].badgeClass}`}
                        >
                          {req.urgency === "critical"
                            ? "วิกฤต"
                            : req.urgency === "high"
                              ? "ด่วนมาก"
                              : "ทั่วไป"}
                        </span>
                      </div>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[9.5px] font-bold ${statusStyle[req.status]}`}
                      >
                        {req.status}
                      </span>
                    </div>

                    <p className="mt-1.5 text-[12px] font-bold">
                      {req.province} · {req.peopleCount} คน
                      {req.vulnerable.length > 0 && (
                        <span className="font-semibold text-[var(--muted)]">
                          {" "}
                          ({req.vulnerable.join(", ")})
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-[var(--muted)]">
                      {req.note}
                    </p>
                    <p className="mt-1 text-[10px] text-[var(--muted)]">
                      ผู้แจ้ง: {req.name} ({req.phone}) · {req.createdAt}
                    </p>

                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => onViewSosOnMap(req)}
                        className="rounded-lg border border-[var(--line)] bg-[var(--soft)] px-2.5 py-1 text-[10.5px] font-bold text-[var(--text)] hover:bg-[var(--pale)]"
                      >
                        ดูบนแผนที่
                      </button>
                      <button
                        type="button"
                        onClick={() => onCycleSosStatus(req.id)}
                        className="rounded-lg border border-[#e8c658] bg-[var(--pale)] px-2.5 py-1 text-[10.5px] font-bold text-[var(--accent-ink)]"
                      >
                        สลับสถานะ →{" "}
                        {statusOrder[(statusOrder.indexOf(req.status) + 1) % statusOrder.length]}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSos(req.id)}
                        className="ml-auto rounded-lg px-2 py-1 text-[10.5px] font-bold text-[#dc2626] hover:bg-[#fee2e2]"
                      >
                        ลบ
                      </button>
                    </div>
                  </article>
                ))
              )}
            </section>
          </div>
        )}

        {tab === "guide" && (
          <div className="space-y-3">
            <div className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
              {disasters.map((name, idx) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={guideIdx === idx}
                  onClick={() => setGuideIdx(idx)}
                  className={`flex-none rounded-full border px-3 py-1.5 text-[11px] font-bold transition ${
                    guideIdx === idx
                      ? "border-[var(--yellow)] bg-[var(--yellow)] text-[#292103]"
                      : "border-[var(--line)] bg-[var(--surface)] text-[var(--muted)]"
                  }`}
                >
                  {name}
                </button>
              ))}
            </div>

            <section className="rounded-2xl border border-[#e8c658] bg-[var(--pale)] p-3 text-[var(--text)]">
              <h3 className="text-[14px] font-extrabold">{guide.title}</h3>
              <p className="mt-1 text-[11.5px] font-medium leading-relaxed text-[var(--accent-ink)]">
                {guide.summary}
              </p>
            </section>

            {(
              [
                ["ก่อนเกิดภัย", guide.before, "bg-[#eff6ff] border-[#93c5fd] text-[#1e40af] dark:bg-[#172554] dark:border-[#1d4ed8] dark:text-[#bfdbfe]"],
                ["ระหว่างเกิดภัย", guide.during, "bg-[#fef2f2] border-[#fca5a5] text-[#991b1b] dark:bg-[#3b1c1c] dark:border-[#7f1d1d] dark:text-[#fecaca]"],
                ["หลังเกิดภัย", guide.after, "bg-[#f0fdf4] border-[#86efac] text-[#166534] dark:bg-[#143322] dark:border-[#166534] dark:text-[#bbf7d0]"],
              ] as [string, string[], string][]
            ).map(([phase, tips, pillClass]) => (
              <section
                key={phase}
                className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3"
              >
                <span
                  className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10.5px] font-extrabold ${pillClass}`}
                >
                  {phase}
                </span>
                <ul className="mt-2 space-y-1.5 text-[11.5px] leading-relaxed">
                  {tips.map((tip) => (
                    <li key={tip} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 flex-none rounded-full bg-[var(--yellow)]" />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}

            <button
              type="button"
              onClick={() => onTab("bag")}
              className="primary flex w-full items-center justify-center gap-2"
            >
              <MiniIcon d="M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" size={16} />
              เปิดเช็กลิสต์กระเป๋าฉุกเฉิน 72 ชม.
            </button>
          </div>
        )}

        {tab === "bag" && (
          <div className="space-y-3">
            <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-[13px] font-extrabold">ความพร้อมกระเป๋าฉุกเฉิน 72 ชม.</h3>
                  <p className="text-[10.5px] text-[var(--muted)]">
                    เตรียมครบแล้ว {checkedCount} จาก {bagItems.length} รายการ (บันทึกในเครื่อง)
                  </p>
                </div>
                <strong className="text-[20px] font-extrabold text-[var(--accent-ink)]">
                  {bagPct}%
                </strong>
              </div>
              <div
                className="mt-2 h-2.5 overflow-hidden rounded-full bg-[var(--soft)]"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={bagPct}
                aria-label="ความคืบหน้าการจัดกระเป๋าฉุกเฉิน"
              >
                <div
                  className="h-full rounded-full bg-[var(--yellow)] transition-all duration-300"
                  style={{ width: `${bagPct}%` }}
                />
              </div>
              {bagPct === 100 && (
                <p className="mt-2 rounded-lg bg-[#dcfce7] px-2.5 py-1.5 text-[11px] font-bold text-[#166534]">
                  ยอดเยี่ยม! กระเป๋าฉุกเฉินของคุณพร้อมรับมือเบื้องต้นแล้ว
                </p>
              )}
            </section>

            {bagCategories.map((cat) => {
              const items = bagItems.filter((item) => item.category === cat);
              if (!items.length) return null;
              return (
                <section
                  key={cat}
                  className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3"
                >
                  <h4 className="mb-2 text-[12px] font-extrabold text-[var(--accent-ink)]">
                    {cat}
                  </h4>
                  <ul className="space-y-1.5">
                    {items.map((item) => {
                      const done = bagChecked.includes(item.id);
                      return (
                        <li key={item.id} className="flex items-center gap-2">
                          <label className="flex flex-1 cursor-pointer items-start gap-2 rounded-lg px-1 py-1 hover:bg-[var(--soft)]">
                            <input
                              type="checkbox"
                              checked={done}
                              onChange={() => onToggleBagItem(item.id)}
                              className="mt-0.5 h-4 w-4 flex-none accent-[#eab308]"
                            />
                            <span
                              className={`text-[11.5px] leading-snug ${
                                done ? "text-[var(--muted)] line-through" : "font-medium"
                              }`}
                            >
                              {item.label}
                            </span>
                          </label>
                          {item.custom && (
                            <button
                              type="button"
                              aria-label={`ลบ ${item.label}`}
                              onClick={() => onDeleteBagItem(item.id)}
                              className="rounded-md px-1.5 py-1 text-[10px] font-bold text-[#dc2626] hover:bg-[#fee2e2]"
                            >
                              ลบ
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}

            <form
              onSubmit={handleAddBag}
              className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3 space-y-2"
            >
              <h4 className="text-[12px] font-extrabold">เพิ่มรายการของจำเป็นเอง</h4>
              <input
                className="w-full rounded-xl border border-[var(--line)] bg-[var(--soft)] px-2.5 py-2 text-[12px]"
                value={newBagLabel}
                onChange={(e) => setNewBagLabel(e.target.value)}
                placeholder="เช่น อาหารสัตว์เลี้ยง, แว่นตาสำรอง..."
                maxLength={80}
              />
              <div className="flex gap-2">
                <select
                  className="flex-1 rounded-xl border border-[var(--line)] bg-[var(--soft)] px-2 py-1.5 text-[11.5px] font-semibold"
                  value={newBagCat}
                  onChange={(e) => setNewBagCat(e.target.value as BagItem["category"])}
                >
                  {bagCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={!newBagLabel.trim()}
                  className="rounded-xl bg-[var(--yellow)] px-3.5 py-1.5 text-[11.5px] font-extrabold text-[#24231e] disabled:opacity-50"
                >
                  + เพิ่ม
                </button>
              </div>
            </form>

            <button
              type="button"
              onClick={onResetBag}
              className="secondary-btn w-full text-[11.5px]"
            >
              รีเซ็ตเช็กลิสต์ทั้งหมด
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
