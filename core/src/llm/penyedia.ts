/**
 * Antarmuka penyedia LLM. Semua skill memanggil lewat sini, jadi mengganti
 * penyedia (OpenCode Go, lainnya) tidak mengubah skill.
 */
export type PesanLlm = { peran: "user" | "assistant"; isi: string };

export type PermintaanLlm = {
  model: string;
  sistem: string;
  pesan: PesanLlm[];
  suhu?: number;
  /** Minta keluaran objek JSON jika penyedia mendukung. */
  json?: boolean;
  maksToken?: number;
};

export type JawabanLlm = {
  teks: string;
  token_masuk: number;
  token_keluar: number;
  model: string;
};

export interface Penyedia {
  nama: string;
  generate(p: PermintaanLlm): Promise<JawabanLlm>;
}

const idSesiAcak = () => {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  return `ses_${c?.randomUUID ? c.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`}`;
};

/**
 * Penyedia dengan API gaya OpenAI (`POST {base}/chat/completions`).
 * OpenCode Go dipakai lewat jalur ini: base URL, kunci, dan nama model dari .env.
 * Endpoint OpenCode otomatis diberi header `x-opencode-session` yang stabil per sesi.
 */
export const penyediaOpenAiKompatibel = (o: { nama: string; baseUrl: string; apiKey: string; jsonMode?: boolean; sessionId?: string }): Penyedia => {
  const sesi = o.sessionId || (/opencode\.ai/i.test(o.baseUrl) ? idSesiAcak() : undefined);
  return {
    nama: o.nama,
    async generate(p) {
      const url = `${o.baseUrl.replace(/\/+$/, "")}/chat/completions`;
      const body: Record<string, unknown> = {
        model: p.model,
        temperature: p.suhu ?? 0.4,
        messages: [{ role: "system", content: p.sistem }, ...p.pesan.map((m) => ({ role: m.peran, content: m.isi }))],
      };
      if (p.maksToken) body.max_tokens = p.maksToken;
      if (p.json && o.jsonMode !== false) body.response_format = { type: "json_object" };
      let res: Response;
      try {
        res = await fetch(url, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${o.apiKey}`,
            ...(sesi ? { "x-opencode-session": sesi } : {}),
          },
          body: JSON.stringify(body),
        });
      } catch (e) {
        throw new Error(`Tidak bisa menghubungi ${url}: ${(e as Error & { cause?: Error }).cause?.message ?? (e as Error).message}`);
      }
      const teksRes = await res.text();
      if (!res.ok) throw new Error(`${o.nama} menjawab HTTP ${res.status}: ${teksRes.slice(0, 500)}`);
      const data = JSON.parse(teksRes) as {
        model?: string;
        choices?: { message?: { content?: string } }[];
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };
      const teks = data.choices?.[0]?.message?.content;
      if (typeof teks !== "string") throw new Error(`${o.nama}: jawaban tanpa isi: ${teksRes.slice(0, 300)}`);
      return { teks, token_masuk: data.usage?.prompt_tokens ?? 0, token_keluar: data.usage?.completion_tokens ?? 0, model: data.model ?? p.model };
    },
  };
};

/**
 * Penyedia tiruan untuk uji: mengembalikan jawaban dari antrean berurutan
 * (boleh jawaban rusak untuk menguji percobaan ulang). Permintaan dicatat.
 */
export const penyediaTiruan = (jawaban: (string | ((p: PermintaanLlm) => string))[]) => {
  const permintaan: PermintaanLlm[] = [];
  const penyedia: Penyedia & { permintaan: PermintaanLlm[] } = {
    nama: "tiruan",
    permintaan,
    async generate(p) {
      permintaan.push(p);
      const j = jawaban.shift();
      if (j === undefined) throw new Error("Penyedia tiruan: antrean jawaban habis");
      const teks = typeof j === "function" ? j(p) : j;
      return { teks, token_masuk: Math.ceil((p.sistem.length + p.pesan.map((m) => m.isi).join("").length) / 4), token_keluar: Math.ceil(teks.length / 4), model: p.model };
    },
  };
  return penyedia;
};
