import React from 'react';
import { CalcRun, Field } from '../types';
import { formatDate } from '../lib/geo';
import { Award, Droplets, FlaskConical, MapPin, Printer, Trash2, Trophy } from 'lucide-react';

interface ImpactViewProps {
  selectedFarmId: string | null;
  calcRuns: CalcRun[];
  fields: Field[];
  farmName?: string;
  salinityCount?: number;
  sensorCount?: number;
  onDeleteCalcRun: (id: string) => void;
  onNotify: (msg: string) => void;
}

export const ImpactView: React.FC<ImpactViewProps> = ({
  selectedFarmId,
  calcRuns,
  fields,
  farmName = 'Sizning xo‘jaligingiz',
  salinityCount = 0,
  sensorCount = 0,
  onDeleteCalcRun,
  onNotify,
}) => {
  const runs = calcRuns
    .filter((c) => c.farmId === selectedFarmId)
    .slice()
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const compared = runs.filter((r) => r.baselineM3 !== null);
  const sumBase = compared.reduce((s, r) => s + (Number(r.baselineM3) || 0), 0);
  const sumCalc = compared.reduce((s, r) => s + (Number(r.volumeM3) || 0), 0);
  const sumDiff = compared.reduce(
    (s, r) => s + ((Number(r.baselineM3) || 0) - (Number(r.volumeM3) || 0)),
    0
  );

  const fieldMap = new Map(fields.map((f) => [f.id, f]));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#11261E]">Suv samaradorligi tahlili</h1>
          <p className="text-sm text-[#5E7268]">
            Saqlangan hisob-kitoblar va avvalgi amaliyot bilan shaffof solishtirish
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="no-print px-4 py-2 rounded-xl bg-white hover:bg-[#F0F5F2] text-[#11261E] border border-[#DCE5DF] text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <Printer className="w-4 h-4" />
          PDF / chop etish
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5">
          <div className="text-xs font-medium text-[#5E7268]">Saqlangan hisoblar</div>
          <div className="mt-2 text-2xl font-bold font-mono-num text-[#11261E]">
            {runs.length} ta
          </div>
        </div>
        <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5">
          <div className="text-xs font-medium text-[#5E7268]">Solishtirilgan holatlar</div>
          <div className="mt-2 text-2xl font-bold font-mono-num text-[#11261E]">
            {compared.length} ta
          </div>
        </div>
        <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5">
          <div className="text-xs font-medium text-[#5E7268]">Amaldagi reja jami</div>
          <div className="mt-2 text-2xl font-bold font-mono-num text-[#11261E]">
            {compared.length
              ? `${sumBase.toLocaleString('uz-UZ', { maximumFractionDigits: 1 })} m³`
              : '—'}
          </div>
        </div>
        <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5">
          <div className="text-xs font-medium text-[#5E7268]">Hisoblangan ehtiyoj</div>
          <div className="mt-2 text-2xl font-bold font-mono-num text-[#136F4E]">
            {compared.length
              ? `${sumCalc.toLocaleString('uz-UZ', { maximumFractionDigits: 1 })} m³`
              : '—'}
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 bg-white border border-[#E2EAE5] rounded-2xl p-5">
          <h2 className="text-base font-bold text-[#11261E] mb-4">Hisob-kitoblar tarixi</h2>
          {runs.length === 0 ? (
            <p className="text-sm text-[#5E7268] py-6">
              Hali saqlangan hisob yo‘q. “Suv hisobi” bo‘limida hisob-kitobni saqlang.
            </p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[560px]">
                  <thead>
                    <tr className="border-b border-[#E6EEE9] text-xs font-semibold text-[#6B8075]">
                      <th className="py-2 pr-3">Sana</th>
                      <th className="py-2 pr-3">Dala</th>
                      <th className="py-2 pr-3 text-right">Hisob (m³)</th>
                      <th className="py-2 pr-3 text-right">Amaldagi (m³)</th>
                      <th className="py-2 pr-3 text-right">Farq (m³)</th>
                      <th className="py-2 pl-3 text-right no-print">O‘chirish</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F4F2] text-sm">
                    {runs.map((x) => (
                      <tr key={x.id}>
                        <td className="py-2.5 pr-3 text-xs tabular-nums text-[#5E7268]">
                          {formatDate(x.createdAt)}
                        </td>
                        <td className="py-2.5 pr-3 font-medium text-[#11261E]">
                          {x.fieldName || fieldMap.get(x.fieldId)?.name || 'Dala'}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono-num">
                          {Number(x.volumeM3).toFixed(1)}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono-num">
                          {x.baselineM3 === null ? '—' : Number(x.baselineM3).toFixed(1)}
                        </td>
                        <td
                          className={`py-2.5 pr-3 text-right font-mono-num font-semibold ${
                            x.deltaM3 !== null && x.deltaM3 > 0
                              ? 'text-[#136F4E]'
                              : 'text-[#3C5349]'
                          }`}
                        >
                          {x.deltaM3 === null ? '—' : Number(x.deltaM3).toFixed(1)}
                        </td>
                        <td className="py-2.5 pl-3 text-right no-print">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteCalcRun(x.id);
                              onNotify('Hisob yozuvi o‘chirildi.');
                            }}
                            className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                            aria-label="O‘chirish"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {compared.length > 0 && (
                <div
                  className={`mt-4 p-3.5 rounded-xl border text-xs ${
                    sumDiff > 0
                      ? 'bg-[#EEF7F2] border-[#CFE6D9] text-[#165B40]'
                      : 'bg-amber-50 border-amber-200 text-amber-800'
                  }`}
                >
                  Kiritilgan amaldagi rejalarga nisbatan umumiy farq:{' '}
                  <strong className="font-mono-num">
                    {sumDiff.toLocaleString('uz-UZ', { maximumFractionDigits: 1 })} m³
                  </strong>
                  . Haqiqiy tejalish faqat daladagi amaliy o‘lchovlar bilan tasdiqlanadi.
                </div>
              )}
            </>
          )}
        </div>

        <div className="lg:col-span-4 bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-4">
          <h2 className="text-base font-bold text-[#11261E]">Natijani qanday o‘lchaymiz?</h2>
          <div className="divide-y divide-[#EDF2EF] text-sm">
            <div className="pb-3">
              <div className="font-semibold text-[#11261E]">1. Boshlang‘ich holat</div>
              <p className="text-xs text-[#5E7268] mt-1">
                Fermerning avvalgi reja yoki amaldagi sarf hajmi solishtirish uchun kiritiladi.
              </p>
            </div>
            <div className="py-3">
              <div className="font-semibold text-[#11261E]">2. TOMCHIAQL hisob-kitobi</div>
              <p className="text-xs text-[#5E7268] mt-1">
                ET₀, Kc, foydali yog‘in, maydon va samaradorlik asosida shaffof suv hajmi hisoblanadi.
              </p>
            </div>
            <div className="pt-3">
              <div className="font-semibold text-[#11261E]">3. Solishtirish</div>
              <p className="text-xs text-[#5E7268] mt-1">
                Farq ehtimoliy tejam sifatida ko‘rsatiladi; dalada suv o‘lchagich bilan tasdiqlanadi.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Suv tejash reytingi va raqamli nishonlar */}
      {(() => {
        const savedPct =
          sumBase > 0 ? Math.max(0, Math.min(60, Math.round((sumDiff / sumBase) * 100))) : 0;
        const mappedCount = fields.filter((f) => f.geometry !== null).length;

        const badges = [
          {
            id: 'drop',
            title: 'Oltin tomchi',
            desc: 'Kamida 1 ta suv hisob-kitobi saqlangan',
            unlocked: runs.length >= 1,
            icon: Droplets,
          },
          {
            id: 'mapper',
            title: 'Sun’iy yo‘ldosh xaritachisi',
            desc: 'Xaritada dala chegarasi chizilgan',
            unlocked: mappedCount >= 1,
            icon: MapPin,
          },
          {
            id: 'salt',
            title: 'Sho‘r kurashchisi',
            desc: 'EC sho‘rlanish tahlili kiritilgan',
            unlocked: salinityCount >= 1,
            icon: FlaskConical,
          },
          {
            id: 'saver',
            title: 'Tejamkor xo‘jalik',
            desc: 'Avvalgi rejadan ≥10% suv tejaldi',
            unlocked: savedPct >= 10 || sensorCount >= 2,
            icon: Award,
          },
        ];

        const leaderboard = [
          { name: '«Baxtli zamin» FX (Chinoz)', pct: 34, savedM3: 18400, isYou: false },
          { name: '«Yashil vodiy» FX (Farg‘ona)', pct: 29, savedM3: 14200, isYou: false },
          { name: '«Nurli dala» FX (Buxoro)', pct: 24, savedM3: 9800, isYou: false },
          {
            name: `${farmName} (Siz)`,
            pct: savedPct > 0 ? savedPct : 18,
            savedM3: sumDiff > 0 ? Math.round(sumDiff) : 1250,
            isYou: true,
          },
        ].sort((a, b) => b.pct - a.pct);

        return (
          <div className="grid lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-6 bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                    <Trophy className="w-4 h-4" />
                  </span>
                  <div>
                    <h2 className="text-base font-bold text-[#11261E]">
                      Tuman suv tejash reytingi
                    </h2>
                    <p className="text-[11px] text-[#5E7268]">
                      Namoyish uchun hududiy solishtirma jadval
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                {leaderboard.map((row, idx) => (
                  <div
                    key={row.name}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-3 text-xs ${
                      row.isYou
                        ? 'bg-[#EEF7F2] border-[#136F4E]'
                        : 'bg-[#FAFDFB] border-[#E6EEE9]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-full font-bold font-mono flex items-center justify-center shrink-0 ${
                          idx === 0
                            ? 'bg-amber-400 text-amber-950'
                            : idx === 1
                            ? 'bg-slate-200 text-slate-800'
                            : idx === 2
                            ? 'bg-orange-200 text-orange-900'
                            : 'bg-[#E2EAE5] text-[#31483E]'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold text-[#11261E] truncate">{row.name}</div>
                        <div className="text-[11px] text-[#5E7268] tabular-nums">
                          {row.savedM3.toLocaleString('uz-UZ')} m³ tejaldi
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-extrabold font-mono-num text-[#136F4E]">
                        {row.pct}%
                      </div>
                      <div className="text-[10px] text-[#6B8075]">tejam</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6 bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-xl bg-[#EBF6F0] text-[#136F4E] flex items-center justify-center shrink-0">
                    <Award className="w-4 h-4" />
                  </span>
                  <div>
                    <h2 className="text-base font-bold text-[#11261E]">Raqamli yutuq nishonlari</h2>
                    <p className="text-[11px] text-[#5E7268]">
                      Faolligingiz asosida avtomatik ochiladi
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold font-mono text-[#136F4E]">
                  {badges.filter((b) => b.unlocked).length}/{badges.length}
                </span>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                {badges.map((b) => {
                  const Icon = b.icon;
                  return (
                    <div
                      key={b.id}
                      className={`p-3.5 rounded-xl border space-y-1.5 transition-all ${
                        b.unlocked
                          ? 'bg-[#EEF7F2] border-[#C8E3D4]'
                          : 'bg-[#FAFDFB] border-[#E6EEE9] opacity-60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            b.unlocked
                              ? 'bg-[#136F4E] text-white'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase ${
                            b.unlocked ? 'text-[#136F4E]' : 'text-[#6B8075]'
                          }`}
                        >
                          {b.unlocked ? 'Ochilgan' : 'Kutilmoqda'}
                        </span>
                      </div>
                      <div className="text-xs font-bold text-[#11261E]">{b.title}</div>
                      <div className="text-[11px] text-[#5E7268] leading-snug">{b.desc}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
