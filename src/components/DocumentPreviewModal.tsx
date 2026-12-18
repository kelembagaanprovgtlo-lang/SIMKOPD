import { useEffect, useState } from 'react';
import { Download, FileText, X } from 'lucide-react';
import { fetchProtectedFileBlobUrl } from '../lib/apiClient.ts';
import type { BuktiDukungItem } from '../types/simkopd.ts';

interface DocumentPreviewModalProps {
  doc: BuktiDukungItem | null;
  onClose: () => void;
}

export function DocumentPreviewModal({ doc, onClose }: DocumentPreviewModalProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    if (!doc) {
      setBlobUrl(null);
      return;
    }

    setLoading(true);
    setError('');
    fetchProtectedFileBlobUrl(doc.id, false)
      .then((res) => {
        if (!active) {
          URL.revokeObjectURL(res.url);
          return;
        }
        createdUrl = res.url;
        setBlobUrl(res.url);
        setMimeType(res.mimeType);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Gagal memuat pratinjau.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [doc]);

  if (!doc) return null;

  const handleDownload = async () => {
    try {
      const res = await fetchProtectedFileBlobUrl(doc.id, true);
      const a = document.createElement('a');
      a.href = res.url;
      a.download = doc.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(res.url), 1000);
    } catch {
      setError('Gagal mengunduh berkas.');
    }
  };

  const isImage = mimeType.startsWith('image/');
  const isPdf = mimeType === 'application/pdf';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 truncate">{doc.namaDokumen}</h3>
            <p className="text-xs text-slate-500 truncate">
              {doc.fileName} · {doc.jenisDokumen} · Tahun {doc.tahunDokumen}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownload}
              className="px-3 py-1.5 bg-[#0B2545] text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 hover:bg-[#13315C]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg border border-slate-200"
              aria-label="Tutup pratinjau"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-slate-100 overflow-auto p-4 flex items-center justify-center min-h-80">
          {loading && <p className="text-sm text-slate-600">Memuat dokumen...</p>}
          {error && <p className="text-sm text-red-600">{error}</p>}
          {!loading && !error && blobUrl && (
            <>
              {isImage && (
                <img
                  src={blobUrl}
                  alt={doc.namaDokumen}
                  className="max-w-full max-h-[72vh] rounded border border-slate-200 bg-white"
                />
              )}
              {isPdf && (
                <iframe
                  src={blobUrl}
                  title={doc.namaDokumen}
                  className="w-full h-[72vh] rounded border border-slate-200 bg-white"
                />
              )}
              {!isImage && !isPdf && (
                <div className="bg-white border border-slate-200 rounded-lg p-8 text-center max-w-md">
                  <FileText className="w-10 h-10 text-slate-400 mx-auto mb-3" />
                  <p className="text-sm font-semibold text-slate-900 mb-1">{doc.fileName}</p>
                  <p className="text-xs text-slate-500 mb-4">
                    Pratinjau langsung hanya tersedia untuk format PDF, JPG, dan PNG. Silakan unduh
                    berkas DOCX/XLSX untuk memeriksanya.
                  </p>
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="px-4 py-2 bg-[#0B2545] text-white text-xs font-semibold rounded-lg"
                  >
                    Unduh Dokumen
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
