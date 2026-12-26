import { put } from '@vercel/blob';

const MAX_BYTES = 4 * 1024 * 1024; // batas body Vercel Function 4,5 MB

export async function POST(request) {
  if (request.headers.get('content-type') !== 'image/jpeg') {
    return Response.json({ error: 'Format harus JPEG.' }, { status: 415 });
  }
  if (Number(request.headers.get('content-length')) > MAX_BYTES) {
    return Response.json({ error: 'Foto terlalu besar.' }, { status: 413 });
  }

  const foto = Buffer.from(await request.arrayBuffer());
  if (foto.length > MAX_BYTES) {
    return Response.json({ error: 'Foto terlalu besar.' }, { status: 413 });
  }
  // Pastikan isinya benar-benar JPEG, bukan hanya header-nya
  if (foto.length < 3 || foto[0] !== 0xff || foto[1] !== 0xd8 || foto[2] !== 0xff) {
    return Response.json({ error: 'File bukan JPEG.' }, { status: 400 });
  }

  try {
    // private: foto tidak bisa dibuka lewat URL publik
    const blob = await put(`foto/${Date.now()}.jpg`, foto, {
      access: 'private',
      addRandomSuffix: true,
      contentType: 'image/jpeg',
    });
    return Response.json({ ok: true, file: blob.pathname });
  } catch (err) {
    console.error('Gagal simpan ke Blob:', err);
    return Response.json({ error: 'Gagal menyimpan foto.' }, { status: 500 });
  }
}
