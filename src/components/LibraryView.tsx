import React, { useState } from 'react';
import { BookItem } from '../types';
import { Search, BookOpen, ExternalLink } from 'lucide-react';

const TOPIC_SHORTCUTS = [
  'irrigation management',
  'drip irrigation agriculture',
  'plant pathology',
  'soil fertility management',
  'cotton agronomy',
];

export const LibraryView: React.FC = () => {
  const [query, setQuery] = useState('');
  const [books, setBooks] = useState<BookItem[]>([]);
  const [source, setSource] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);

  async function runSearch(term: string) {
    const clean = term.trim();
    if (!clean) return;
    setQuery(clean);
    setLoading(true);
    setError(null);
    setSearched(true);
    try {
      const res = await fetch(`/api/books/search?q=${encodeURIComponent(clean)}`);
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Katalogdan natija olinmadi.');
      setBooks(Array.isArray(payload.books) ? payload.books : []);
      setSource(String(payload.source || ''));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Qidiruvda xatolik yuz berdi.');
      setBooks([]);
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    runSearch(query);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#11261E]">Agronomik kutubxona</h1>
        <p className="text-sm text-[#5E7268]">
          Ochiq kataloglardan agronomik kitoblarni qidiring va qonuniy ko‘rish havolalarini oching
        </p>
      </div>

      <div className="bg-white border border-[#E2EAE5] rounded-2xl p-5 space-y-4">
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#6B8075] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              required
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Masalan: irrigation management, plant pathology, soil science"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#D4E0D9] text-sm focus:outline-none focus:border-[#136F4E]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 rounded-xl bg-[#136F4E] hover:bg-[#0E573D] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
          >
            {loading ? 'Qidirilmoqda…' : 'Qidirish'}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[#5E7268]">Tezkor mavzular:</span>
          {TOPIC_SHORTCUTS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => runSearch(t)}
              className="px-2.5 py-1 rounded-lg bg-[#F4F8F5] hover:bg-[#E5F2EB] text-[#11261E] border border-[#DCE5DF]"
            >
              {t}
            </button>
          ))}
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
            {error}
          </div>
        )}

        {!searched ? (
          <div className="py-10 text-center text-sm text-[#5E7268]">
            Qidiruv so‘zini kiriting yoki yuqoridagi mavzulardan birini tanlang.
          </div>
        ) : loading ? (
          <div className="py-10 text-center text-sm text-[#5E7268]">Kitoblar qidirilmoqda…</div>
        ) : books.length === 0 ? (
          <div className="py-10 text-center text-sm text-[#5E7268]">
            Ushbu so‘rov bo‘yicha kitoblar topilmadi. Boshqa kalit so‘z bilan urinib ko‘ring.
          </div>
        ) : (
          <div className="space-y-3">
            <div className="text-xs text-[#6B8075]">
              Manba: {source} · {books.length} ta kitob topildi
            </div>
            <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
              {books.map((book) => (
                <div
                  key={book.id}
                  className="p-4 rounded-xl border border-[#E2EAE5] bg-[#FAFDFB] flex gap-3.5"
                >
                  {book.thumbnail ? (
                    <img
                      src={book.thumbnail}
                      alt={book.title}
                      referrerPolicy="no-referrer"
                      className="w-20 h-28 object-cover rounded-lg border border-[#DCE5DF] shrink-0 bg-[#EEF4F0]"
                    />
                  ) : (
                    <div className="w-20 h-28 rounded-lg bg-gradient-to-br from-[#E6F4ED] to-[#D4E7DC] border border-[#C7DED0] flex flex-col items-center justify-center p-2 text-center shrink-0">
                      <BookOpen className="w-6 h-6 text-[#136F4E] mb-1" />
                      <span className="text-[10px] font-semibold text-[#136F4E] line-clamp-2">
                        Kitob
                      </span>
                    </div>
                  )}

                  <div className="min-w-0 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-[#11261E] line-clamp-2">
                        {book.title}
                      </h3>
                      <p className="text-xs text-[#5E7268] mt-1 line-clamp-1">
                        {book.authors.join(', ')}
                      </p>
                      {book.publishedDate && (
                        <p className="text-xs text-[#83968C] mt-0.5 font-mono-num">
                          {book.publishedDate}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {book.pdfLink && (
                        <a
                          href={book.pdfLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded-lg bg-[#136F4E] text-white text-xs font-semibold inline-flex items-center gap-1"
                        >
                          PDF <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {book.previewLink && (
                        <a
                          href={book.previewLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded-lg border border-[#D4E0D9] bg-white text-[#136F4E] text-xs font-semibold inline-flex items-center gap-1"
                        >
                          Ko‘rish <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {book.buyLink && (
                        <a
                          href={book.buyLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded-lg border border-[#D4E0D9] bg-white text-[#3C5349] text-xs font-semibold inline-flex items-center gap-1"
                        >
                          Sotib olish <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
