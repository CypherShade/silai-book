// Small square design photo that opens the full picture in a new tab [C]
//
//   <PhotoThumb url={photo.url} alt="Design photo 1 for Kurta" />
//
// Cloudinary makes the small version itself: adding "c_fill,w_160,h_160" to
// the address returns a cropped 160 px copy, so phones don't download 3 MB.

import Image from 'next/image';

export function thumbUrl(url: string): string {
  return url.replace('/upload/', '/upload/c_fill,w_160,h_160,q_auto/');
}

export default function PhotoThumb({ url, alt }: { url: string; alt: string }) {
  return (
    <a href={url} target="_blank" rel="noreferrer" className="block size-20 overflow-hidden rounded-xl border border-gray-200 transition-colors hover:border-brand-400">
      <Image src={thumbUrl(url)} alt={alt} width={80} height={80} unoptimized className="size-20 object-cover" />
    </a>
  );
}
