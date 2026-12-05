import React from 'react';
import { CalcRun, Field } from '../types';
import { formatDate } from '../lib/geo';
import { Printer, Trash2 } from 'lucide-react';

interface ImpactViewProps {
  selectedFarmId: string | null;
  calcRuns: CalcRun[];
  fields: Field[];
  onDeleteCalcRun: (id: string) => void;
  onNotify: (msg: string) => void;
}

export const ImpactView: React.FC<ImpactViewProps> = ({
  selectedFarmId,
  calcRuns,
  fields,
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
    </div>
  );
};
