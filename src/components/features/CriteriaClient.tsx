'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Lock,
  Pencil,
  Plus,
  Save,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { useToast } from '@/components/ui/ToastProvider';
import { formatIdNumber } from '@/lib/smart-engine';
import type { Criterion, CriterionType, SmartResult } from '@/lib/types';

const CRIT_VARS = [
  'var(--viz-c1)',
  'var(--viz-c2)',
  'var(--viz-c3)',
  'var(--viz-c4)',
  'var(--viz-c5)',
];

interface CriteriaClientProps {
  smart: SmartResult;
  canWrite: boolean;
  canDeleteExtra: boolean;
}

export function CriteriaClient({ smart, canWrite, canDeleteExtra }: CriteriaClientProps) {
  const router = useRouter();
  const { notify } = useToast();

  // Assumptions state
  const [users, setUsers] = useState(String(smart.assumptions.users));
  const [kurs, setKurs] = useState(String(smart.assumptions.kurs));
  const [minReviews, setMinReviews] = useState(String(smart.assumptions.minReviews));
  const [sensTargetCode, setSensTargetCode] = useState(smart.assumptions.sensTargetCode);
  const [sensWeightUp, setSensWeightUp] = useState(String(smart.assumptions.sensWeightUp));
  const [sensWeightDown, setSensWeightDown] = useState(String(smart.assumptions.sensWeightDown));
  const [savingAssump, setSavingAssump] = useState(false);

  const isDirty =
    users !== String(smart.assumptions.users) ||
    kurs !== String(smart.assumptions.kurs) ||
    minReviews !== String(smart.assumptions.minReviews) ||
    sensTargetCode !== smart.assumptions.sensTargetCode ||
    sensWeightUp !== String(smart.assumptions.sensWeightUp) ||
    sensWeightDown !== String(smart.assumptions.sensWeightDown);

  // Criterion modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Criterion | null>(null);
  const [cCode, setCCode] = useState('');
  const [cName, setCName] = useState('');
  const [cType, setCType] = useState<CriterionType>('Benefit');
  const [cWeight, setCWeight] = useState('50');
  const [cDesc, setCDesc] = useState('');
  const [savingCrit, setSavingCrit] = useState(false);
  const [critError, setCritError] = useState('');

  const costCount = smart.criteria.filter((c) => c.type === 'Cost').length;
  const benefitCount = smart.criteria.length - costCount;

  function openCreateCrit() {
    setEditing(null);
    setCCode(`C${smart.criteria.length + 1}`);
    setCName('');
    setCType('Benefit');
    setCWeight('50');
    setCDesc('');
    setCritError('');
    setModalOpen(true);
  }

  function openEditCrit(c: Criterion) {
    setEditing(c);
    setCCode(c.code);
    setCName(c.name);
    setCType(c.type);
    setCWeight(String(c.weight));
    setCDesc(c.description);
    setCritError('');
    setModalOpen(true);
  }

  async function saveCriterion(e: React.FormEvent) {
    e.preventDefault();
    setCritError('');
    setSavingCrit(true);
    try {
      const url = editing ? `/api/criteria/${editing.id}` : '/api/criteria';
      const method = editing ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: cCode,
          name: cName,
          type: cType,
          weight: Number(cWeight),
          description: cDesc,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setCritError(data.error || 'Gagal menyimpan kriteria.');
        return;
      }
      setModalOpen(false);
      notify(
        editing ? `Kriteria ${cCode} diperbarui.` : `Kriteria ${cCode} ditambahkan.`,
        'success',
      );
      router.refresh();
    } catch {
      setCritError('Gagal terhubung ke server.');
    } finally {
      setSavingCrit(false);
    }
  }

  async function deleteCriterion(c: Criterion) {
    const res = await fetch(`/api/criteria/${c.id}`, { method: 'DELETE' });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      notify(data.error || 'Gagal menghapus kriteria.', 'danger');
      return;
    }
    notify(`Kriteria ${c.code} telah dihapus.`, 'success');
    router.refresh();
  }

  async function saveAssumptions(e: React.FormEvent) {
    e.preventDefault();
    setSavingAssump(true);
    try {
      const res = await fetch('/api/assumptions', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          users: Number(users),
          kurs: Number(kurs),
          minReviews: Number(minReviews),
          sensTargetCode,
          sensWeightUp: Number(sensWeightUp),
          sensWeightDown: Number(sensWeightDown),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        notify(data.error || 'Gagal memperbarui asumsi.', 'danger');
        return;
      }
      notify('Asumsi global berhasil disimpan ke MySQL.', 'success');
      router.refresh();
    } catch {
      notify('Gagal terhubung ke server.', 'danger');
    } finally {
      setSavingAssump(false);
    }
  }

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div className="stack-xs">
          <h1>Kriteria, Bobot, dan Asumsi</h1>
          <p className="text-sm text-muted">
            Langkah 1 sampai 3 SMART untuk bobot dan parameter global. Kriteria inti C1 hingga C5 dikunci agar rumus biaya tetap selaras dengan buku kerja Excel; kriteria tambahan dimulai dari C6.
          </p>
        </div>
        {canWrite ? (
          <button type="button" onClick={openCreateCrit} className="btn btn--primary">
            <Plus className="w-4 h-4" aria-hidden="true" /> Tambah kriteria
          </button>
        ) : (
          <span className="tag tag--blue">Mode baca (Peran User)</span>
        )}
      </div>

      {/* Normalized Weights Ribbon */}
      <section className="pane-slate p-lg stack-md">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2>Distribusi Bobot Ternormalisasi (Σ wⱼ = 1,000000)</h2>
            <p className="text-xs text-muted mt-0.5">
              Rumus: wⱼ = w&apos;ⱼ / Σ w&apos;ₖ, total bobot mentah saat ini:{' '}
              <strong className="text-ink num font-medium">{smart.weightSum}</strong>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="tag tag--rose">
              <TrendingDown className="w-3.5 h-3.5" aria-hidden="true" />
              {costCount} Cost
            </span>
            <span className="tag tag--emerald">
              <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
              {benefitCount} Benefit
            </span>
          </div>
        </div>

        <div
          className="flex w-full overflow-hidden"
          style={{
            height: 16,
            borderRadius: 99,
            background: 'var(--color-paper-3)',
            gap: 3,
            padding: 3,
          }}
        >
          {smart.criteria.map((c, j) => (
            <div
              key={c.id}
              style={{
                width: `${((smart.normalizedWeights[j] ?? 0) * 100).toFixed(2)}%`,
                background: CRIT_VARS[j % CRIT_VARS.length],
                borderRadius: 99,
              }}
              title={`${c.code}: ${formatIdNumber((smart.normalizedWeights[j] ?? 0) * 100, 1)}%`}
            />
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
          {smart.criteria.map((c, j) => (
            <div key={c.id} className="pane-subtle p-sm stack-2xs">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 font-medium text-ink">
                  <span
                    style={{
                      width: 9,
                      height: 9,
                      borderRadius: 99,
                      background: CRIT_VARS[j % CRIT_VARS.length],
                      display: 'inline-block',
                    }}
                  />
                  {c.code}
                </span>
                <span className="num font-medium text-ink">
                  {formatIdNumber((smart.normalizedWeights[j] ?? 0) * 100, 1)}%
                </span>
              </div>
              <span className="text-xs text-muted truncate" title={c.name}>
                {c.name}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Criteria Table */}
      <section className="pane-glass overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th>Kode</th>
              <th>Nama kriteria</th>
              <th>Tipe</th>
              <th className="text-right">Bobot w&apos;ⱼ</th>
              <th>Normalisasi wⱼ</th>
              {canWrite ? <th className="text-right">Aksi</th> : null}
            </tr>
          </thead>
          <tbody>
            {smart.criteria.map((c, i) => (
              <tr key={c.id}>
                <td className="whitespace-nowrap">
                  <span className="inline-flex items-center gap-2">
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 99,
                        background: CRIT_VARS[i % CRIT_VARS.length],
                        display: 'inline-block',
                      }}
                    />
                    <span className="code-badge">{c.code}</span>
                    {c.isCore ? (
                      <span title="Kriteria inti terkunci">
                        <Lock className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
                      </span>
                    ) : null}
                  </span>
                </td>
                <td>
                  <div className="font-medium text-ink">{c.name}</div>
                  {c.description ? (
                    <div className="text-xs text-muted mt-0.5">{c.description}</div>
                  ) : null}
                </td>
                <td>
                  <span className={`tag ${c.type === 'Cost' ? 'tag--rose' : 'tag--emerald'}`}>
                    {c.type === 'Cost' ? (
                      <TrendingDown className="w-3 h-3" aria-hidden="true" />
                    ) : (
                      <TrendingUp className="w-3 h-3" aria-hidden="true" />
                    )}
                    {c.type}
                  </span>
                </td>
                <td className="num text-right font-medium text-ink">{c.weight}</td>
                <td>
                  <div className="flex items-center gap-3">
                    <div
                      style={{
                        flex: 1,
                        maxWidth: 150,
                        height: 8,
                        borderRadius: 99,
                        background: 'var(--color-rule)',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: `${Math.min(100, Math.round((smart.normalizedWeights[i] ?? 0) * 300))}%`,
                          height: '100%',
                          background: CRIT_VARS[i % CRIT_VARS.length],
                          borderRadius: 99,
                        }}
                      />
                    </div>
                    <span className="num text-xs font-medium text-ink">
                      {formatIdNumber(smart.normalizedWeights[i] ?? 0, 6)}
                    </span>
                  </div>
                </td>
                {canWrite ? (
                  <td className="text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditCrit(c)}
                        className="btn btn--ghost btn--sm text-accent"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        Ubah {c.code}
                      </button>
                      {!c.isCore && canDeleteExtra ? (
                        <button
                          type="button"
                          onClick={() => deleteCriterion(c)}
                          className="btn btn--ghost btn--sm text-error"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Hapus {c.code}
                        </button>
                      ) : null}
                    </div>
                  </td>
                ) : null}
              </tr>
            ))}
            <tr style={{ background: 'var(--color-surface-subtle)' }}>
              <td colSpan={3} className="text-sm font-medium text-muted">
                Total akumulasi bobot
              </td>
              <td className="num text-right font-medium text-ink">{smart.weightSum}</td>
              <td className="num font-medium text-emerald">1,000000 (100%)</td>
              {canWrite ? <td /> : null}
            </tr>
          </tbody>
        </table>
      </section>

      {/* Global Assumptions Form */}
      <form className="pane-slate p-lg stack-md" onSubmit={saveAssumptions}>
        <div className="flex flex-wrap items-start justify-between gap-3 hairline-b pb-4">
          <div className="stack-2xs">
            <h2>Asumsi Perhitungan Biaya, Ulasan & Skenario Sensitivitas</h2>
            <p className="text-xs text-muted">
              Parameter sel kuning Excel. Rumus C1: (HargaUser × Pengguna × 12 + Platform × 12 + Tetap) × Kurs / 1.000.000.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {isDirty ? (
              <span className="tag tag--amber">Perubahan belum disimpan</span>
            ) : (
              <span className="tag tag--emerald">Tersimpan di MySQL</span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="pane-subtle p-md">
            <label htmlFor="assump-users" className="field-label">
              Jumlah pengguna ERP aktif
            </label>
            <input
              id="assump-users"
              type="number"
              min="1"
              disabled={!canWrite}
              value={users}
              onChange={(e) => setUsers(e.target.value)}
              className="inp num font-semibold"
            />
            <p className="inp-help">Pengali lisensi bulanan per user (× 12 bulan).</p>
          </div>
          <div className="pane-subtle p-md">
            <label htmlFor="assump-kurs" className="field-label">
              Kurs USD ke IDR (Rp)
            </label>
            <input
              id="assump-kurs"
              type="number"
              min="1"
              step="1"
              disabled={!canWrite}
              value={kurs}
              onChange={(e) => setKurs(e.target.value)}
              className="inp num font-semibold"
            />
            <p className="inp-help">Konversi biaya tahunan USD ke jutaan Rupiah.</p>
          </div>
          <div className="pane-subtle p-md">
            <label htmlFor="assump-rev" className="field-label">
              Minimum ulasan Capterra
            </label>
            <input
              id="assump-rev"
              type="number"
              min="0"
              disabled={!canWrite}
              value={minReviews}
              onChange={(e) => setMinReviews(e.target.value)}
              className="inp num font-semibold"
            />
            <p className="inp-help">Ambang validitas sampel rating pengguna.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 hairline-t pt-4">
          <div>
            <label htmlFor="sens-code" className="field-label">
              Target kriteria uji sensitivitas
            </label>
            <select
              id="sens-code"
              disabled={!canWrite}
              value={sensTargetCode}
              onChange={(e) => setSensTargetCode(e.target.value)}
              className="inp"
            >
              {smart.criteria.map((c) => (
                <option key={c.id} value={c.code}>
                  {c.code}: {c.name} ({c.type})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="sens-up" className="field-label">
              Skenario bobot naik
            </label>
            <input
              id="sens-up"
              type="number"
              min="1"
              disabled={!canWrite}
              value={sensWeightUp}
              onChange={(e) => setSensWeightUp(e.target.value)}
              className="inp num"
            />
          </div>
          <div>
            <label htmlFor="sens-down" className="field-label">
              Skenario bobot turun
            </label>
            <input
              id="sens-down"
              type="number"
              min="1"
              disabled={!canWrite}
              value={sensWeightDown}
              onChange={(e) => setSensWeightDown(e.target.value)}
              className="inp num"
            />
          </div>
        </div>

        {canWrite ? (
          <div className="flex justify-end gap-2 pt-1">
            {isDirty ? (
              <button
                type="button"
                onClick={() => {
                  setUsers(String(smart.assumptions.users));
                  setKurs(String(smart.assumptions.kurs));
                  setMinReviews(String(smart.assumptions.minReviews));
                  setSensTargetCode(smart.assumptions.sensTargetCode);
                  setSensWeightUp(String(smart.assumptions.sensWeightUp));
                  setSensWeightDown(String(smart.assumptions.sensWeightDown));
                }}
                className="btn btn--ghost"
              >
                Reset perubahan
              </button>
            ) : null}
            <button
              type="submit"
              disabled={savingAssump}
              aria-busy={savingAssump}
              className="btn btn--primary"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              {savingAssump ? 'Menyimpan...' : 'Simpan asumsi'}
            </button>
          </div>
        ) : null}
      </form>

      {/* Criterion Add/Edit Modal */}
      {modalOpen ? (
        <div
          className="scrim"
          role="dialog"
          aria-modal="true"
          aria-labelledby="crit-modal-title"
        >
          <form className="modal-panel stack-md" onSubmit={saveCriterion}>
            <div className="flex items-center justify-between gap-2 hairline-b pb-3">
              <div>
                <h2 id="crit-modal-title">
                  {editing ? `Ubah Kriteria ${editing.code}` : 'Tambah Kriteria Baru'}
                </h2>
                <p className="text-xs text-muted mt-0.5">Konfigurasi kriteria SMART</p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup dialog kriteria"
                className="icon-btn icon-btn--sm"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {critError ? (
              <div role="alert" className="pane-danger p-sm text-xs text-error font-medium">
                {critError}
              </div>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="cm-code" className="field-label">
                  Kode kriteria
                </label>
                <input
                  id="cm-code"
                  value={cCode}
                  disabled={Boolean(editing?.isCore)}
                  onChange={(e) => setCCode(e.target.value)}
                  required
                  className="inp num font-mono"
                />
              </div>
              <div>
                <label htmlFor="cm-weight" className="field-label">
                  Bobot awal w&apos;ⱼ
                </label>
                <input
                  id="cm-weight"
                  type="number"
                  min="1"
                  max="1000"
                  value={cWeight}
                  onChange={(e) => setCWeight(e.target.value)}
                  required
                  className="inp num"
                />
              </div>
            </div>

            <div>
              <label htmlFor="cm-type" className="field-label">
                Polaritas / Tipe kriteria
              </label>
              <select
                id="cm-type"
                value={cType}
                onChange={(e) => setCType(e.target.value as CriterionType)}
                className="inp"
              >
                <option value="Cost">Cost: Semakin kecil semakin baik</option>
                <option value="Benefit">Benefit: Semakin besar semakin baik</option>
              </select>
            </div>

            <div>
              <label htmlFor="cm-name" className="field-label">
                Nama kriteria
              </label>
              <input
                id="cm-name"
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                placeholder="Contoh: Kelengkapan Modul Produksi"
                required
                className="inp"
              />
            </div>

            <div>
              <label htmlFor="cm-desc" className="field-label">
                Keterangan pengukuran
              </label>
              <input
                id="cm-desc"
                value={cDesc}
                onChange={(e) => setCDesc(e.target.value)}
                placeholder="Satuan atau cara penilaian kriteria"
                className="inp"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="btn btn--quiet"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingCrit}
                aria-busy={savingCrit}
                className="btn btn--primary"
              >
                {savingCrit ? 'Menyimpan...' : 'Simpan kriteria'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
