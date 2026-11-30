'use client';

import { api } from '@/lib/api';

export type UploadKind = 'image' | 'video';
export type UploadResult = { url: string; publicId: string; width?: number; height?: number };

// Cloudinary free plan limits (per file)
const MAX_BYTES: Record<UploadKind, number> = { image: 10 * 1024 * 1024, video: 100 * 1024 * 1024 };

/**
 * Uploads straight from the browser to Cloudinary using a short-lived signature
 * from our API, reporting progress 0–100.
 */
export async function uploadToCloudinary(file: File, kind: UploadKind, onProgress?: (pct: number) => void): Promise<UploadResult> {
  if (!file.type.startsWith(`${kind}/`)) throw new Error(`Please choose a ${kind} file.`);
  if (file.size > MAX_BYTES[kind]) throw new Error(`File is too large. Max ${MAX_BYTES[kind] / 1024 / 1024} MB on the free plan.`);

  const sig = await api<{ signature: string; timestamp: number; folder: string; apiKey: string; uploadUrl: string }>('/uploads/signature', {
    body: { resourceType: kind },
  });

  const form = new FormData();
  form.append('file', file);
  form.append('api_key', sig.apiKey);
  form.append('timestamp', String(sig.timestamp));
  form.append('signature', sig.signature);
  form.append('folder', sig.folder);

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', sig.uploadUrl);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) resolve({ url: data.secure_url, publicId: data.public_id, width: data.width, height: data.height });
        else reject(new Error(data.error?.message || 'Upload failed.'));
      } catch {
        reject(new Error('Upload failed.'));
      }
    };
    xhr.onerror = () => reject(new Error('Network error while uploading.'));
    xhr.send(form);
  });
}

/** Opens the OS file picker and resolves with the chosen file (or null). */
export function pickFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.onchange = () => resolve(input.files?.[0] || null);
    input.click();
  });
}
