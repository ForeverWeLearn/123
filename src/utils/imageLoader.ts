import type { LoadedImage } from '../types/annotation';

export function loadImageFromSrc(src: string, name: string): Promise<LoadedImage> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      resolve({
        src,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        name,
      });
    };
    img.onerror = () => {
      reject(new Error('Không thể tải ảnh.'));
    };
    img.src = src;
  });
}

export async function loadImageFromFile(file: File): Promise<LoadedImage> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Không thể đọc tệp ảnh.'));
      }
    };
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
    reader.readAsDataURL(file);
  });

  return loadImageFromSrc(dataUrl, file.name);
}

export function triggerCanvasDownload(canvas: HTMLCanvasElement, filename: string): void {
  const baseName = filename.replace(/\.[^/.]+$/, '') || 'anh-dem-doi-tuong';
  const downloadName = `${baseName}-annotated.png`;

  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = downloadName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
}
