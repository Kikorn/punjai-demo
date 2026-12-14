import { useState, type FormEvent } from "react";
import {
  formatThaiDateNow,
  volunteerRoles,
  type ItemNeed,
  type ItemPledge,
  type VolunteerSignup,
} from "./prototypeStore";

export type CenterSummary = {
  id: number;
  name: string;
  district: string;
  distance: number;
};

export function InKindDonationPanel({
  needs,
  centers,
  query,
  pledges,
  onAddPledge,
  onTogglePledgeStatus,
  onDeletePledge,
}: {
  needs: ItemNeed[];
  centers: CenterSummary[];
  query: string;
  pledges: ItemPledge[];
  onAddPledge: (pledge: ItemPledge) => void;
  onTogglePledgeStatus: (id: string) => void;
  onDeletePledge: (id: string) => void;
}) {
  const [selectedNeedId, setSelectedNeedId] = useState<string | null>(null);
  const [qty, setQty] = useState("2");
  const [dropoffDate, setDropoffDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [note, setNote] = useState("");
  const [feedback, setFeedback] = useState("");

  const centerMap = new Map(centers.map((c) => [c.id, c]));
  const q = query.trim().toLowerCase();
  const filteredNeeds = needs
    .filter((n) => {
      if (!q) return true;
      const c = centerMap.get(n.centerId);
      return (
        n.name.toLowerCase().includes(q) ||
        (c?.name.toLowerCase().includes(q) ?? false) ||
        (c?.district.toLowerCase().includes(q) ?? false)
      );
    })
    .sort((a, b) => {
      const da = centerMap.get(a.centerId)?.distance ?? 999;
      const db = centerMap.get(b.centerId)?.distance ?? 999;
      return da - db || Number(Boolean(b.urgent)) - Number(Boolean(a.urgent));
    });

  function submitPledge(e: FormEvent<HTMLFormElement>, need: ItemNeed) {
    e.preventDefault();
    const c = centerMap.get(need.centerId);
    const amount = Math.max(1, Math.min(999, parseInt(qty, 10) || 1));
    const pledge: ItemPledge = {
      id: `ITEM-${Date.now().toString().slice(-5)}`,
      needId: need.id,
      centerId: need.centerId,
      centerName: c?.name ?? "ศูนย์รับบริจาค",
      itemName: need.name,
      qty: amount,
      unit: need.unit,
      dropoffDate,
      note: note.trim(),
      createdAt: formatThaiDateNow(),
      status: "นัดส่งมอบแล้ว",
    };
    onAddPledge(pledge);
    setSelectedNeedId(null);
    setQty("2");
    setNote("");
    setFeedback(`บันทึกนัดส่งมอบ ${need.name} จำนวน ${amount} ${need.unit} แล้ว`);
    window.setTimeout(() => setFeedback(""), 4000);
  }

  return (
    <div className="space-y-2.5">
      <p className="money-note">
        <span>จับคู่รายการสิ่งของที่แต่ละศูนย์ยังขาดแคลน นัดวันส่งมอบได้ทันที (ข้อมูลจำลอง)</span>
      </p>

      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-[#86efac] bg-[#dcfce7] px-3 py-2 text-[11px] font-bold text-[#166534]"
        >
          {feedback}
        </div>
      )}

      {filteredNeeds.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[var(--line)] bg-[var(--surface)] px-3 py-5 text-center text-[12px] text-[var(--muted)]">
          ไม่พบรายการสิ่งของที่ตรงกับ “{query}”
        </p>
      ) : (
        <div className="space-y-2">
          {filteredNeeds.map((need) => {
            const c = centerMap.get(need.centerId);
            const pct = Math.min(100, Math.round((need.received / need.goal) * 100));
            const open = selectedNeedId === need.id;
            return (
              <article
                key={need.id}
                className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <strong className="text-[12.5px] font-extrabold">{need.name}</strong>
                      {need.urgent && (
                        <span className="rounded-full border border-[#fca5a5] bg-[#fee2e2] px-1.5 py-0.5 text-[9px] font-extrabold text-[#991b1b]">
                          ขาดด่วน
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[10.5px] text-[var(--muted)]">
                      {c?.name} · เขต{c?.district} ({c?.distance} กม.)
                    </p>
                  </div>
                  <span className="flex-none text-[11px] font-extrabold text-[var(--accent-ink)]">
                    {pct}%
                  </span>
                </div>

                <div
                  className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--soft)]"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={pct}
                >
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      need.urgent ? "bg-[#ea580c]" : "bg-[var(--yellow)]"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="mt-1 flex items-center justify-between text-[10px] text-[var(--muted)]">
                  <span>
                    ได้รับแล้ว <b className="text-[var(--text)]">{need.received}</b> / {need.goal}{" "}
                    {need.unit}
                  </span>
                  <span>ยังขาดอีก {Math.max(0, need.goal - need.received)} {need.unit}</span>
                </div>

                {!open ? (
                  <button
                    type="button"
                    onClick={() => setSelectedNeedId(need.id)}
                    className="mt-2.5 w-full rounded-xl border border-[#e8c658] bg-[var(--pale)] py-1.5 text-[11.5px] font-extrabold text-[var(--accent-ink)] hover:brightness-95"
                  >
                    + นัดนำสิ่งของไปบริจาค
                  </button>
                ) : (
                  <form
                    onSubmit={(e) => submitPledge(e, need)}
                    className="mt-2.5 space-y-2 rounded-xl border border-[var(--line)] bg-[var(--soft)] p-2.5"
                  >
                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-[10.5px] font-bold text-[var(--muted)]">
                        จำนวน ({need.unit})
                        <input
                          type="number"
                          min={1}
                          max={999}
                          value={qty}
                          onChange={(e) => setQty(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 py-1.5 text-[12px] font-bold text-[var(--text)]"
                          required
                        />
                      </label>
                      <label className="text-[10.5px] font-bold text-[var(--muted)]">
                        วันที่นัดส่งมอบ
                        <input
                          type="date"
                          value={dropoffDate}
                          onChange={(e) => setDropoffDate(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 py-1.5 text-[11px] font-semibold text-[var(--text)]"
                          required
                        />
                      </label>
                    </div>
                    <input
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="หมายเหตุ เช่น ส่งช่วงบ่าย / กล่องใหญ่"
                      maxLength={100}
                      className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-[11.5px] text-[var(--text)]"
                    />
                    <div className="flex gap-1.5">
                      <button
                        type="submit"
                        className="flex-1 rounded-lg bg-[var(--yellow)] py-1.5 text-[11.5px] font-extrabold text-[#24231e]"
                      >
                        ยืนยันนัดส่งมอบ
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedNeedId(null)}
                        className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-[11px] font-bold text-[var(--muted)]"
                      >
                        ยกเลิก
                      </button>
                    </div>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      )}

      {pledges.length > 0 && (
        <section className="pt-1 space-y-1.5">
          <h4 className="text-[12px] font-extrabold">รายการนัดบริจาคของคุณ ({pledges.length})</h4>
          {pledges.map((p) => (
            <div
              key={p.id}
              className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-2.5 text-[11px]"
            >
              <div className="flex items-center justify-between gap-2">
                <strong className="font-extrabold">
                  {p.itemName} · {p.qty} {p.unit}
                </strong>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[9.5px] font-bold ${
                    p.status === "ส่งมอบแล้ว"
                      ? "border-[#86efac] bg-[#dcfce7] text-[#166534]"
                      : "border-[#fcd34d] bg-[#fef3c7] text-[#92400e]"
                  }`}
                >
                  {p.status}
                </span>
              </div>
              <p className="mt-0.5 text-[10.5px] text-[var(--muted)]">
                {p.centerName} · นัดวันที่ {p.dropoffDate}
              </p>
              {p.note && <p className="mt-0.5 text-[10px] text-[var(--muted)]">หมายเหตุ: {p.note}</p>}
              <div className="mt-1.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onTogglePledgeStatus(p.id)}
                  className="rounded-md bg-[var(--pale)] px-2 py-0.5 text-[10px] font-bold text-[var(--accent-ink)]"
                >
                  {p.status === "นัดส่งมอบแล้ว" ? "ทำเครื่องหมายส่งมอบแล้ว" : "เปลี่ยนกลับเป็นนัดส่งมอบ"}
                </button>
                <button
                  type="button"
                  onClick={() => onDeletePledge(p.id)}
                  className="ml-auto text-[10px] font-bold text-[#dc2626] hover:underline"
                >
                  ยกเลิก
                </button>
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

export function VolunteerPanel({
  defaultName,
  defaultProvince,
  provinceNames,
  signups,
  onAddSignup,
  onDeleteSignup,
}: {
  defaultName: string;
  defaultProvince: string;
  provinceNames: string[];
  signups: VolunteerSignup[];
  onAddSignup: (entry: VolunteerSignup) => void;
  onDeleteSignup: (id: string) => void;
}) {
  const [name, setName] = useState(defaultName);
  const [phone, setPhone] = useState("");
  const [province, setProvince] = useState(defaultProvince);
  const [role, setRole] = useState<string>(volunteerRoles[0]);
  const [availability, setAvailability] = useState("เสาร์-อาทิตย์");
  const [hasVehicle, setHasVehicle] = useState(false);
  const [note, setNote] = useState("");
  const [feedback, setFeedback] = useState("");

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    const entry: VolunteerSignup = {
      id: `VOL-${Date.now().toString().slice(-5)}`,
      name: name.trim(),
      phone: phone.trim(),
      province,
      role,
      availability,
      hasVehicle,
      note: note.trim(),
      createdAt: formatThaiDateNow(),
      status: "ลงทะเบียนแล้ว",
    };
    onAddSignup(entry);
    setPhone("");
    setNote("");
    setHasVehicle(false);
    setFeedback(`ลงทะเบียนอาสาสมัคร ${entry.id} สำเร็จ ขอบคุณที่ร่วมช่วยเหลือครับ`);
    window.setTimeout(() => setFeedback(""), 4000);
  }

  return (
    <div className="space-y-3">
      <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3">
        <h3 className="text-[13px] font-extrabold">ลงทะเบียนอาสาสมัคร</h3>
        <p className="mt-0.5 text-[10.5px] text-[var(--muted)]">
          ระบุทักษะและพื้นที่ที่สะดวกช่วยงาน (เก็บข้อมูลในเครื่องเพื่อสาธิต)
        </p>

        <form onSubmit={handleSubmit} className="mt-2.5 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[10.5px] font-bold text-[var(--muted)]">
              ชื่อ-นามสกุล
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--soft)] px-2.5 py-2 text-[12px] text-[var(--text)]"
                placeholder="ชื่อ-นามสกุล"
              />
            </label>
            <label className="text-[10.5px] font-bold text-[var(--muted)]">
              เบอร์ติดต่อ
              <input
                required
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--soft)] px-2.5 py-2 text-[12px] text-[var(--text)]"
                placeholder="08x-xxx-xxxx"
              />
            </label>
          </div>

          <label className="block text-[10.5px] font-bold text-[var(--muted)]">
            บทบาทที่ต้องการช่วย
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--soft)] px-2 py-2 text-[12px] font-semibold text-[var(--text)]"
            >
              {volunteerRoles.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-2">
            <label className="text-[10.5px] font-bold text-[var(--muted)]">
              จังหวัดที่สะดวก
              <select
                value={province}
                onChange={(e) => setProvince(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--soft)] px-2 py-2 text-[12px] font-semibold text-[var(--text)]"
              >
                {provinceNames.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-[10.5px] font-bold text-[var(--muted)]">
              วันเวลาที่สะดวก
              <select
                value={availability}
                onChange={(e) => setAvailability(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--soft)] px-2 py-2 text-[12px] font-semibold text-[var(--text)]"
              >
                <option value="เสาร์-อาทิตย์">เสาร์-อาทิตย์</option>
                <option value="วันธรรมดา">วันธรรมดา</option>
                <option value="สะดวกทุกวัน">สะดวกทุกวัน</option>
                <option value="พร้อมเรียกตัวฉุกเฉิน">พร้อมเรียกตัวฉุกเฉิน</option>
              </select>
            </label>
          </div>

          <label className="flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--soft)] px-2.5 py-2 text-[11.5px] font-semibold">
            <input
              type="checkbox"
              checked={hasVehicle}
              onChange={(e) => setHasVehicle(e.target.checked)}
              className="h-4 w-4 accent-[#eab308]"
            />
            <span>มีรถยนต์ / รถกระบะ / เรือส่วนตัวช่วยขนส่งได้</span>
          </label>

          <textarea
            rows={2}
            maxLength={180}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="ทักษะพิเศษ เช่น ปฐมพยาบาล ว่ายน้ำเก่ง สื่อสารภาษาอังกฤษ (ถ้ามี)"
            className="w-full resize-none rounded-xl border border-[var(--line)] bg-[var(--soft)] px-2.5 py-2 text-[11.5px] text-[var(--text)]"
          />

          <button type="submit" className="primary w-full">
            ยืนยันลงทะเบียนอาสาสมัคร
          </button>
        </form>

        {feedback && (
          <p
            role="status"
            className="mt-2.5 rounded-xl border border-[#86efac] bg-[#dcfce7] px-3 py-2 text-[11px] font-bold text-[#166534]"
          >
            {feedback}
          </p>
        )}
      </section>

      <section className="space-y-1.5">
        <h4 className="text-[12px] font-extrabold">รายการลงทะเบียนของคุณ ({signups.length})</h4>
        {signups.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--line)] bg-[var(--surface)] px-3 py-4 text-center text-[11.5px] text-[var(--muted)]">
            ยังไม่มีรายการลงทะเบียนอาสาสมัคร
          </p>
        ) : (
          signups.map((v) => (
            <article
              key={v.id}
              className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3 text-[11px]"
            >
              <div className="flex items-center justify-between gap-2">
                <strong className="text-[12px] font-extrabold">{v.role}</strong>
                <span className="rounded-full border border-[#86efac] bg-[#dcfce7] px-2 py-0.5 text-[9.5px] font-bold text-[#166534]">
                  {v.status}
                </span>
              </div>
              <p className="mt-1 text-[var(--muted)]">
                {v.name} ({v.phone}) · {v.province} · {v.availability}
              </p>
              {v.hasVehicle && (
                <p className="mt-0.5 font-bold text-[var(--accent-ink)]">✓ มียานพาหนะช่วยขนส่ง</p>
              )}
              {v.note && <p className="mt-0.5 text-[var(--muted)]">{v.note}</p>}
              <div className="mt-1.5 flex items-center justify-between">
                <span className="text-[10px] text-[var(--muted)]">
                  รหัส {v.id} · {v.createdAt}
                </span>
                <button
                  type="button"
                  onClick={() => onDeleteSignup(v.id)}
                  className="text-[10px] font-bold text-[#dc2626] hover:underline"
                >
                  ยกเลิก
                </button>
              </div>
            </article>
          ))
        )}
      </section>
    </div>
  );
}
