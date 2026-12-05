import path from 'node:path';

export const ALLOWED_EXTENSIONS = new Set(['.txt', '.md', '.docx', '.pdf']);
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export async function extractTextFromBuffer(params: {
  originalname: string;
  buffer: Buffer;
}): Promise<{ filename: string; text: string }> {
  const safeName = path.basename(params.originalname || 'contract.txt');
  const ext = path.extname(safeName).toLowerCase();

  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new Error(
      'Unsupported file format. Upload .pdf, .docx, .txt, or .md files.'
    );
  }

  if (params.buffer.length === 0) {
    throw new Error('Uploaded document is empty.');
  }

  if (params.buffer.length > MAX_UPLOAD_BYTES) {
    throw new Error('Uploaded document exceeds the 10 MB limit.');
  }

  let extracted = '';
  if (ext === '.txt' || ext === '.md') {
    extracted = params.buffer.toString('utf8');
  } else if (ext === '.docx') {
    const mammothMod = await import('mammoth');
    const mammoth = mammothMod.default ?? mammothMod;
    const result = await mammoth.extractRawText({ buffer: params.buffer });
    extracted = result.value;
  } else if (ext === '.pdf') {
    const { PDFParse } = await import('pdf-parse');
    const parser = new PDFParse({ data: params.buffer });
    try {
      const result = await parser.getText();
      extracted = result.text;
    } finally {
      await parser.destroy();
    }
  }

  const trimmed = extracted.trim();
  if (!trimmed) {
    throw new Error('Uploaded document contains no extractable text.');
  }

  return {
    filename: safeName,
    text: trimmed,
  };
}
