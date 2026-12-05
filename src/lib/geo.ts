import { CROP_NAMES, Field, GeoPolygon, SensorReading, WorkspaceData } from '../types';

export function uid(): string {
  return 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export function formatHa(value: number): string {
  return (Number(value) || 0).toLocaleString('uz-UZ', { maximumFractionDigits: 2 });
}

export function formatDate(value: string): string {
  try {
    return new Date(value).toLocaleString('uz-UZ', {
      dateStyle: 'short',
      timeStyle: 'short',
    });
  } catch {
    return value || '';
  }
}

export function areaHaFromGeometry(g: GeoPolygon | null | undefined): number {
  if (!g || !g.coordinates) return 0;
  const rings =
    g.type === 'Polygon'
      ? (g.coordinates as number[][][])
      : (g.coordinates as number[][][][])[0];
  const ring = rings?.[0] ?? [];
  if (ring.length < 3) return 0;

  const R = 6378137;
  let area = 0;
  for (let i = 0; i < ring.length; i++) {
    const p1 = ring[i];
    const p2 = ring[(i + 1) % ring.length];
    area +=
      (((p2[0] - p1[0]) * Math.PI) / 180) *
      (2 + Math.sin((p1[1] * Math.PI) / 180) + Math.sin((p2[1] * Math.PI) / 180));
  }
  return Math.abs((area * R * R) / 2) / 10000;
}

export function getLatestSensor(sensors: SensorReading[], fieldId: string): SensorReading | undefined {
  return sensors
    .filter((s) => s.fieldId === fieldId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
}

export function exportWorkspaceCsv(data: WorkspaceData, farmId: string | null): void {
  const fields = data.fields.filter((f) => f.farmId === farmId);
  const logs = data.waterLogs.filter((l) => l.farmId === farmId);
  const calcRuns = data.calcRuns.filter((c) => c.farmId === farmId);

  const fieldMap = new Map<string, Field>(data.fields.map((f) => [f.id, f]));
  const rows: (string | number)[][] = [
    ['Turi', 'Dala', 'Ekin', 'Maydon (ga)', 'Namlik (%)', 'Harorat (C)', 'Suv (litr)', 'Sana'],
  ];

  fields.forEach((f) => {
    const s = getLatestSensor(data.sensors, f.id);
    rows.push([
      'Dala',
      f.name,
      CROP_NAMES[f.crop] || f.crop,
      f.area,
      s?.moisture ?? '',
      s?.soilTemp ?? '',
      '',
      '',
    ]);
  });

  logs.forEach((l) => {
    const f = fieldMap.get(l.fieldId);
    rows.push([
      'Suv sarfi',
      f?.name || 'Dala',
      f ? CROP_NAMES[f.crop] : '',
      f?.area ?? '',
      '',
      '',
      l.liters,
      l.date,
    ]);
  });

  calcRuns.forEach((c) => {
    rows.push([
      'Suv hisob-kitobi',
      c.fieldName || '',
      CROP_NAMES[c.crop] || c.crop,
      c.area,
      '',
      '',
      Math.round(c.liters),
      c.createdAt,
    ]);
  });

  const csv =
    '\ufeff' +
    rows
      .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';'))
      .join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'tomchiaql_hisobot.csv';
  a.click();
  URL.revokeObjectURL(url);
}
